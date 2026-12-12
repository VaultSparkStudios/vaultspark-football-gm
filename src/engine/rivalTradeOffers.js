/**
 * Rival GM inbound trade offers (S62).
 *
 * Before this module, trades were 100% player-initiated: rival GM archetypes
 * were a read-only scouting table and the multi-asset TradeService had no
 * offer-generation entry point. Now rival front offices act on the player:
 * each regular-season week (spiking through the deadline window) a rival with
 * a genuine roster need may construct an offer for one of the controlled
 * team's surplus veterans.
 *
 * Honesty contract:
 * - Packages are built by probing the real TradeService.evaluate authority —
 *   the CPU can only propose what the shared valuation/cap/challenge pipeline
 *   already endorses. No parallel valuation math exists here.
 * - Offers are deterministic per seed (dedicated market RNG), bounded (max 2 pending,
 *   log capped), expire honestly, and carry a rationale naming the rival's
 *   archetype and need — no hidden bonuses, no outcome prediction.
 */

import { getRivalGmPersona, getRivalGmMemory, personaGrudgeLine, recordRivalGmMemory } from "./rivalGmPersona.js";
import { tradeWindow } from "../../public/lib/tradeWindow.js";

const OFFER_LOG_LIMIT = 20;
const MAX_PENDING = 2;
const MIN_GAMES_FOR_MARKET_SHIFT = 6;
const DEADLINE_REASON = "trade-deadline-closed";
const DEADLINE_RESOLUTION = "The league trade deadline has passed.";

function offerList(league) {
  if (!Array.isArray(league.inboundTradeOffers)) league.inboundTradeOffers = [];
  return league.inboundTradeOffers;
}

function offerTradeWindow(session) {
  return tradeWindow({ currentWeek: session.currentWeek, phase: session.phase, settings: session.league.settings });
}

export function expireInboundTradeOffers(session, window = offerTradeWindow(session)) {
  const league = session.league;
  const expired = [];
  for (const offer of offerList(league)) {
    if (offer.status === "pending" && (!window.open || offer.year < session.currentYear || session.currentWeek > offer.expiresWeek)) {
      offer.status = "expired";
      offer.resolvedWeek = session.currentWeek;
      offer.resolution = window.open ? "The offer window closed without a response." : DEADLINE_RESOLUTION;
      if (!window.open) offer.resolutionReasonCode = DEADLINE_REASON;
      expired.push(offer);
    }
  }
  return expired;
}

function controlledSurplusTargets(session) {
  const teamId = session.controlledTeamId;
  return session.league.players
    .filter(
      (player) =>
        player.teamId === teamId &&
        player.status === "active" &&
        (player.rosterSlot || "active") === "active" &&
        (player.overall || 0) >= 76 &&
        (player.age || 27) >= 24 &&
        (player.age || 27) <= 32
    )
    .sort((a, b) => (b.overall || 0) - (a.overall || 0) || String(a.id).localeCompare(String(b.id)))
    .slice(0, 12);
}

function rivalCandidates(session, target) {
  // AI maintenance keeps every roster at template COUNTS, so numeric shortfall
  // is a dead signal. Real trade appetite is a QUALITY gap: the rival's best
  // player at the position is clearly worse than the offered veteran.
  const controlled = session.controlledTeamId;
  return session.league.teams
    .filter((team) => team.id !== controlled)
    .map((team) => {
      const bestAtPosition = session.league.players
        .filter(
          (player) =>
            player.teamId === team.id &&
            player.status === "active" &&
            (player.rosterSlot || "active") === "active" &&
            player.position === target.position
        )
        .reduce((best, player) => Math.max(best, player.overall || 0), 0);
      const upgradeGap = (target.overall || 0) - bestAtPosition;
      if (upgradeGap < 4) return null;
      const plan = resolveRivalAcquisitionPlan(team, target, session.currentYear);
      if (!plan) return null;
      const urgency = plan.posture === "contender" ? 1.5 : plan.posture === "rebuild" ? 0.7 : 1;
      return { team, plan, needSeverity: Math.round(upgradeGap * urgency) };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        b.needSeverity - a.needSeverity ||
        (b.team.overallRating || 0) - (a.team.overallRating || 0) ||
        String(a.team.id).localeCompare(String(b.team.id))
    )
    .slice(0, 3);
}

function rivalPickAssets(session, teamId) {
  return (session.getDraftPickAssets(teamId) || [])
    .filter((pick) => pick.ownerTeamId === teamId || !pick.ownerTeamId)
    .sort((a, b) => (a.year || 0) - (b.year || 0) || (a.round || 9) - (b.round || 9));
}

function rivalOfferablePlayers(session, rival, target, plan) {
  // Young or pick-adjacent talent the rival would move for a proven veteran.
  return session.league.players
    .filter(
      (player) =>
        player.teamId === rival.id &&
        player.status === "active" &&
        (player.rosterSlot || "active") === "active" &&
        player.id !== target.id &&
        (!plan.retainYoungPlayers || player.age >= 27) &&
        (player.overall || 0) >= 68 &&
        (player.overall || 0) <= (target.overall || 76) - 2
    )
    .sort((a, b) => (b.potential || 0) - (a.potential || 0) || String(a.id).localeCompare(String(b.id)))
    .slice(0, 4);
}

function rivalMarketPosture(rival, year) {
  const profile = rival.strategyProfile || "balanced";
  if (["contender", "win-now"].includes(profile)) return { posture: "contender", form: "" };
  if (profile === "rebuild") return { posture: profile, form: "" };

  const { year: seasonYear, wins, losses, ties = 0 } = rival.season || {};
  if (seasonYear !== year || ![wins, losses, ties].every((value) => Number.isInteger(value) && value >= 0)) {
    return { posture: profile, form: "" };
  }
  const games = wins + losses + ties;
  if (games < MIN_GAMES_FOR_MARKET_SHIFT) return { posture: profile, form: "" };
  const winRate = (wins + ties / 2) / games;
  const form = `At ${wins}-${losses}${ties ? `-${ties}` : ""}, `;
  if (winRate >= 2 / 3) return { posture: "contender", form };
  if (winRate <= 1 / 3) return { posture: "rebuild", form };
  return { posture: profile, form: "" };
}

export function resolveRivalAcquisitionPlan(rival, target, year) {
  const { posture, form } = rivalMarketPosture(rival, year);
  const runway = target.contract?.yearsRemaining;
  if (posture === "rebuild") {
    if (!Number.isFinite(target.age) || target.age > 27 || !Number.isFinite(runway) || runway < 2) return null;
    return {
      reasonCode: "rebuild-with-control",
      throughYear: year + 1,
      posture,
      minimumPickRound: 3,
      retainYoungPlayers: true,
      rationale: `${form}${rival.id} see ${target.name} as a ${target.position} upgrade signed through next season. Their rebuild keeps early picks and young players.`
    };
  }
  if (posture === "contender") {
    return {
      reasonCode: "contend-this-season",
      throughYear: year,
      posture,
      minimumPickRound: 1,
      retainYoungPlayers: false,
      rationale: `${form}${rival.id} are trying to win this season and see ${target.name} as an immediate upgrade at ${target.position}.`
    };
  }
  return {
    reasonCode: "upgrade-with-pick-flexibility",
    throughYear: Number.isFinite(runway) && runway >= 2 ? year + 1 : year,
    posture,
    minimumPickRound: 1,
    retainYoungPlayers: false,
    rationale: `${rival.id} rate ${target.name} as a clear upgrade at ${target.position}.`
  };
}

function packageAttempts({ picks, players, plan }) {
  // Escalating, deterministic ladder of realistic packages: picks first,
  // then player+pick sweeteners. The evaluate authority culls fantasy.
  const attempts = [];
  const eligiblePicks = picks.filter((pick) => pick.round >= plan.minimumPickRound);
  const secondRounder = eligiblePicks.find((pick) => pick.round === 2);
  const firstRounder = eligiblePicks.find((pick) => pick.round === 1);
  const thirdRounder = eligiblePicks.find((pick) => pick.round === 3);
  if (plan.retainYoungPlayers && eligiblePicks[0]) attempts.push({ playerIds: [], pickIds: [eligiblePicks[0].id] });
  if (secondRounder) attempts.push({ playerIds: [], pickIds: [secondRounder.id] });
  if (players[0]) attempts.push({ playerIds: [players[0].id], pickIds: [] });
  if (players[0] && thirdRounder) attempts.push({ playerIds: [players[0].id], pickIds: [thirdRounder.id] });
  if (firstRounder) attempts.push({ playerIds: [], pickIds: [firstRounder.id] });
  if (players[0] && secondRounder) attempts.push({ playerIds: [players[0].id], pickIds: [secondRounder.id] });
  if (players[1] && firstRounder) attempts.push({ playerIds: [players[1].id], pickIds: [firstRounder.id] });
  return attempts;
}

/**
 * Weekly generation hook. Offer draws never consume game simulation randomness.
 * Returns the created offer or null (an honest no-offer week).
 */
export function generateInboundTradeOffers(session) {
  const league = session.league;
  const week = session.currentWeek;
  const window = offerTradeWindow(session);
  expireInboundTradeOffers(session, window);
  if (session.phase !== "regular-season" || !window.open) return null;
  const offers = offerList(league);
  if (offers.filter((offer) => offer.status === "pending").length >= MAX_PENDING) return null;

  const rng = session.rngStreams?.stream("inbound-trade-offers") ?? session.rng;
  const deadline = window.closing;
  const chance = deadline ? 0.6 : 0.22;
  if (!rng.chance(chance)) return null;

  const targets = controlledSurplusTargets(session);
  if (!targets.length) return null;
  const target = targets[rng.int(0, Math.min(targets.length, 6) - 1)];
  if (!target) return null;
  // One live offer per player at a time.
  if (offers.some((offer) => offer.status === "pending" && offer.requestedPlayerIds.includes(target.id))) return null;

  const rivals = rivalCandidates(session, target);
  if (!rivals.length) return null;
  const { team: rival, plan } = rivals[rng.int(0, rivals.length - 1)];
  const offerId = `TRO-${session.currentYear}-W${week}-${rival.id}-${target.id}`;
  if (offers.some((offer) => offer.id === offerId)) return null;

  const picks = rivalPickAssets(session, rival.id);
  const players = rivalOfferablePlayers(session, rival, target, plan);
  const trade = session.services?.trades;
  if (!trade) return null;

  for (const attempt of packageAttempts({ picks, players, plan })) {
    const input = {
      teamA: rival.id,
      teamB: session.controlledTeamId,
      teamAPlayerIds: attempt.playerIds,
      teamBPlayerIds: [target.id],
      teamAPickIds: attempt.pickIds,
      teamBPickIds: []
    };
    const alreadyDeclined = offers.some((offer) => offer.year === session.currentYear && offer.fromTeamId === rival.id &&
      offer.status === "declined" && offer.requestedPlayerIds?.includes(target.id) &&
      (offer.offeredPlayerIds || []).join("|") === attempt.playerIds.join("|") &&
      (offer.offeredPickIds || []).join("|") === attempt.pickIds.join("|"));
    if (alreadyDeclined) continue;
    const evaluation = trade.evaluate(input);
    if (!evaluation.ok) continue;

    const offer = {
      id: offerId,
      year: session.currentYear,
      week,
      fromTeamId: rival.id,
      toTeamId: session.controlledTeamId,
      requestedPlayerIds: [target.id],
      requestedPlayers: [{ playerId: target.id, name: target.name, pos: target.position, ovr: target.overall }],
      offeredPlayerIds: attempt.playerIds,
      offeredPlayers: attempt.playerIds.map((id) => {
        const player = players.find((row) => row.id === id);
        return { playerId: id, name: player?.name || id, pos: player?.position || "?", ovr: player?.overall || 0 };
      }),
      offeredPickIds: attempt.pickIds,
      offeredPicks: attempt.pickIds.map((id) => {
        const pick = picks.find((row) => row.id === id);
        return { id, year: pick?.year, round: pick?.round };
      }),
      // S109 — the seam's own need read rides on the rationale, so the line the
      // GM sees is the reason the verdict was reached, not a restatement of it.
      rationale: [plan.rationale, evaluation.valuation?.[rival.id]?.needRead]
        .filter(Boolean)
        .join(" "),
      acquisitionPlan: { reasonCode: plan.reasonCode, throughYear: plan.throughYear },
      offeredCapSpace: evaluation.capAfter?.[session.controlledTeamId] ?? null,
      archetype: plan.posture,
      gmName: getRivalGmPersona(session.league, rival.id).name,
      gmLine: personaGrudgeLine(getRivalGmPersona(session.league, rival.id), getRivalGmMemory(session.league, rival.id)),
      deadlineWindow: deadline,
      expiresWeek: Math.min(window.deadlineWeek ?? Infinity, session.sportRules?.structure?.regularSeasonWeeks ?? 18, week + (deadline ? 1 : 2)),
      status: "pending",
      createdAt: `${session.currentYear}-W${week}`,
      valuation: evaluation.valuation?.[session.controlledTeamId] || null
    };
    offers.unshift(offer);
    if (offers.length > OFFER_LOG_LIMIT) offers.length = OFFER_LOG_LIMIT;
    return offer;
  }
  return null;
}

/**
 * Player response authority: accept | decline | counter.
 * Accept re-evaluates through TradeService NOW and commits with the fresh
 * fingerprint — a changed league fails closed with a 409-style receipt.
 */
export function respondToInboundTradeOffer(session, { offerId, action } = {}) {
  const offers = offerList(session.league);
  const offer = offers.find((row) => row.id === offerId);
  if (!offer) return { ok: false, status: 404, error: "Trade offer not found." };
  const window = offerTradeWindow(session);
  expireInboundTradeOffers(session, window);
  if (offer.status !== "pending") {
    const expiredAtDeadline = offer.status === "expired" &&
      (offer.resolutionReasonCode === DEADLINE_REASON || offer.resolution === DEADLINE_RESOLUTION);
    if (!window.open && expiredAtDeadline) {
      return { ok: false, status: 409, reasonCode: DEADLINE_REASON, error: offer.resolution, offer };
    }
    return { ok: false, status: 409, reasonCode: "offer-not-pending", error: `This offer is already ${offer.status}.`, offer };
  }
  if (!["accept", "decline", "counter"].includes(action)) {
    return { ok: false, status: 400, error: "Action must be accept, decline, or counter." };
  }
  const offerDecision = {
    offerId: offer.id,
    action,
    rationale: offer.rationale || null,
    proposedCapSpace: offer.offeredCapSpace ?? null,
    acquisitionPlan: offer.acquisitionPlan || null,
    deadlineWindow: offer.deadlineWindow === true
  };
  const recordUncommittedOffer = () => session.logTransaction({
    type: "trade-offer-decision",
    teamA: offer.toTeamId,
    teamB: offer.fromTeamId,
    details: { offerDecision }
  });
  if (action === "decline") {
    offer.status = "declined";
    offer.resolvedWeek = session.currentWeek;
    offer.resolution = "Front office declined the offer.";
    recordUncommittedOffer();
    recordRivalGmMemory(session.league, offer.fromTeamId, {
      type: "declined-inbound",
      year: session.currentYear,
      week: session.currentWeek,
      summary: `Offer for ${offer.requestedPlayers?.[0]?.name || "a player"} was declined.`
    });
    return { ok: true, offer };
  }
  if (action === "counter") {
    offer.status = "countered";
    offer.resolvedWeek = session.currentWeek;
    offer.resolution = "Front office opened counter negotiations at the trade desk.";
    recordUncommittedOffer();
    // The counter flows through the existing trade workspace: the same
    // TradeService valuation that produced this offer judges the counter.
    return {
      ok: true,
      offer,
      counterPrefill: {
        teamA: offer.toTeamId,
        teamB: offer.fromTeamId,
        teamAPlayerIds: offer.requestedPlayerIds,
        teamBPlayerIds: offer.offeredPlayerIds,
        teamBPickIds: offer.offeredPickIds
      }
    };
  }
  const trade = session.services?.trades;
  if (!trade) return { ok: false, status: 500, error: "Trade service unavailable." };
  const input = {
    teamA: offer.fromTeamId,
    teamB: offer.toTeamId,
    teamAPlayerIds: offer.offeredPlayerIds,
    teamBPlayerIds: offer.requestedPlayerIds,
    teamAPickIds: offer.offeredPickIds,
    teamBPickIds: []
  };
  const evaluation = trade.evaluate(input);
  if (!evaluation.ok) {
    offer.status = "expired";
    offer.resolvedWeek = session.currentWeek;
    offer.resolution = `The league changed since the offer was made (${evaluation.reasonCode || "re-evaluation failed"}).`;
    return { ok: false, status: 409, reasonCode: "offer-stale", error: offer.resolution, offer };
  }
  const commit = trade.commit({ ...input, expectedPlanFingerprint: evaluation.plan?.fingerprint }, {
    offerDecision: { ...offerDecision, committedCapSpace: evaluation.capAfter?.[offer.toTeamId] ?? null }
  });
  if (!commit.ok) {
    offer.status = "expired";
    offer.resolvedWeek = session.currentWeek;
    offer.resolution = commit.error || "Commit failed after evaluation.";
    return { ok: false, status: commit.status || 409, reasonCode: commit.reasonCode || "offer-commit-failed", error: offer.resolution, offer };
  }
  offer.status = "accepted";
  offer.resolvedWeek = session.currentWeek;
  offer.resolution = "Trade completed.";
  return { ok: true, offer, trade: commit };
}

export function getInboundTradeOffers(session) {
  const window = offerTradeWindow(session);
  expireInboundTradeOffers(session, window);
  return {
    week: session.currentWeek,
    deadlineWindow: window.closing,
    offers: offerList(session.league).slice(0, OFFER_LOG_LIMIT).map((offer) =>
      offer.status === "pending" && window.declared && offer.expiresWeek > window.deadlineWeek
        ? { ...offer, expiresWeek: window.deadlineWeek } : offer)
  };
}
