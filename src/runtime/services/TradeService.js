/**
 * Characterized trade transaction authority.
 *
 * Evaluation is read-only. Commit mutates live assets only after the complete
 * refusal pipeline succeeds, then refreshes every derived index exactly once.
 */
import { buildTradePlan } from "./tradePlan.js";
import { transferableCapHit, retainPracticeChargeOnTrade } from '../../domain/earnedPracticeCap.js';
import { standardElevationRosterRefusal } from '../../domain/standardElevations.js';
import { elevationInjuryReleaseRefusal } from '../../domain/elevationInjuryPay.js';
import { getRivalGmPersona, recordRivalGmMemory } from "../../engine/rivalGmPersona.js";
import { buildTradeNeedProfile, evaluateTradeValue as evaluateTradeValueDefault, tradeNeedMultiplier } from "../../engine/aiTeamStrategy.js";

export class TradeService {
  constructor(session, strategies = {}) {
    this.session = session;
    this.strategies = strategies;
  }

  /**
   * The trade window is closed once the regular season passes the declared
   * deadline week, and stays closed through the postseason. It reopens with the
   * new league year, which the offseason phases represent.
   */
  _deadlineRefusal() {
    const session = this.session;
    const deadlineWeek = Number(session?.league?.settings?.tradeDeadlineWeek);
    if (!Number.isFinite(deadlineWeek)) return null;

    const phase = session?.phase;
    const week = Number(session?.currentWeek);
    const closed = phase === "postseason"
      || (phase === "regular-season" && Number.isFinite(week) && week > deadlineWeek);
    if (!closed) return null;

    return {
      ok: false,
      status: 409,
      reasonCode: "trade-deadline-closed",
      error: phase === "postseason"
        ? "The trade deadline has passed. The window reopens in the offseason."
        : `The trade deadline passed at the end of Week ${deadlineWeek}. The window reopens in the offseason.`,
      deadlineWeek
    };
  }

  _createPlan(input = {}) {
    return buildTradePlan(this.session, input);
  }

  evaluate(input = {}) {
    const {
      teamA,
      teamB,
      teamAPlayerIds = [],
      teamBPlayerIds = [],
      teamAPickIds = [],
      teamBPickIds = []
    } = input;
    const session = this.session;
    const {
      clamp,
      isTradeValueAcceptable,
      pickTradeValueForTeam,
      playerTradeValueForTeam,
      teamPlayersAll,
      teamTransactionAiProfile
    } = this.strategies;
    if (!session.getTeamById(teamA) || !session.getTeamById(teamB)) {
      return { ok: false, error: "Invalid team IDs.", reasonCode: "invalid-team" };
    }
    if (teamA === teamB) return { ok: false, error: "Teams must be different.", reasonCode: "same-team" };

    // One owned asset can pay for a trade only once. Besides inflating value,
    // duplicate player IDs would count the same outgoing cap hit repeatedly.
    const playerIds = [...teamAPlayerIds, ...teamBPlayerIds];
    const pickIds = [...teamAPickIds, ...teamBPickIds];
    if (new Set(playerIds).size !== playerIds.length || new Set(pickIds).size !== pickIds.length) {
      return { ok: false, error: "Each asset can appear only once in a trade package.", reasonCode: "duplicate-asset" };
    }

    const fromA = teamAPlayerIds
      .map((id) => session.getPlayerById(id))
      .filter((player) => player?.teamId === teamA)
      .filter(Boolean);
    const fromB = teamBPlayerIds
      .map((id) => session.getPlayerById(id))
      .filter((player) => player?.teamId === teamB)
      .filter(Boolean);
    // A pick is only an asset while its draft is still ahead of us and it has
    // not been used. Before S67 nothing consumed picks and nothing floored the
    // year, so an already-spent 2027 first was still tradeable in 2029.
    const tradeable = (pick, owner) =>
      Boolean(pick) && pick.ownerTeamId === owner && pick.consumed !== true && pick.year > session.currentYear;
    const picksA = teamAPickIds.map((id) => session.getDraftPickById(id)).filter((pick) => tradeable(pick, teamA));
    const picksB = teamBPickIds.map((id) => session.getDraftPickById(id)).filter((pick) => tradeable(pick, teamB));

    if (
      fromA.length !== teamAPlayerIds.length ||
      fromB.length !== teamBPlayerIds.length ||
      picksA.length !== teamAPickIds.length ||
      picksB.length !== teamBPickIds.length
    ) {
      return { ok: false, error: "Invalid asset in trade package.", reasonCode: "invalid-asset" };
    }
    for(const player of [...fromA,...fromB]){const elevationRefusal=standardElevationRosterRefusal(player)||elevationInjuryReleaseRefusal(player);if(elevationRefusal)return elevationRefusal;}

    const challengeA = session.getChallengeRestrictions(teamA);
    const challengeB = session.getChallengeRestrictions(teamB);
    const incomingTop10ToA = picksB.filter((pick) => (pick.originalPickIndex || 99) <= 10);
    const incomingTop10ToB = picksA.filter((pick) => (pick.originalPickIndex || 99) <= 10);
    if (!challengeA.allowTop10PickTrading && incomingTop10ToA.length) {
      return {
        ok: false,
        error: "This challenge mode blocks acquiring top-10 draft picks.",
        reasonCode: "challenge-top10-picks"
      };
    }
    if (!challengeB.allowTop10PickTrading && incomingTop10ToB.length) {
      return {
        ok: false,
        error: "This challenge mode blocks acquiring top-10 draft picks.",
        reasonCode: "challenge-top10-picks"
      };
    }

    const capA = session.getTeamCapSummary(teamA).capSpace;
    const capB = session.getTeamCapSummary(teamB).capSpace;
    const outgoingA = fromA.reduce((sum, player) => sum + transferableCapHit(player.contract), 0);
    const incomingA = fromB.reduce((sum, player) => sum + transferableCapHit(player.contract), 0);
    const outgoingB = fromB.reduce((sum, player) => sum + transferableCapHit(player.contract), 0);
    const incomingB = fromA.reduce((sum, player) => sum + transferableCapHit(player.contract), 0);

    if (capA + outgoingA - incomingA < 0 || capB + outgoingB - incomingB < 0) {
      return {
        ok: false,
        error: "Trade failed cap check.",
        reasonCode: "cap-failed",
        capAfter: {
          [teamA]: capA + outgoingA - incomingA,
          [teamB]: capB + outgoingB - incomingB
        }
      };
    }

    const teamAObj = session.getTeamById(teamA);
    const teamBObj = session.getTeamById(teamB);
    const rosterA = teamPlayersAll(session.league, teamA);
    const rosterB = teamPlayersAll(session.league, teamB);
    // S109 — a CPU club judges the package as its GM, against its own exposed
    // rooms. The controlled club keeps the flat read: the human is the GM there.
    const controlledId = session.controlledTeamId;
    const cpuSide = (team) =>
      team?.id && team.id !== controlledId
        ? { persona: getRivalGmPersona(session.league, team.id), rosterNeeds: buildTradeNeedProfile(session.league, team.id) }
        : { persona: null, rosterNeeds: [] };
    const sideA = cpuSide(teamAObj);
    const sideB = cpuSide(teamBObj);
    const playerValueOutA = fromA.reduce(
      (sum, player) => sum + playerTradeValueForTeam(player, teamAObj, rosterA, { incoming: false }),
      0
    );
    const playerValueInA = fromB.reduce(
      (sum, player) =>
        sum + playerTradeValueForTeam(player, teamAObj, rosterA, { incoming: true }) * tradeNeedMultiplier(player.position, sideA.rosterNeeds),
      0
    );
    const playerValueOutB = fromB.reduce(
      (sum, player) => sum + playerTradeValueForTeam(player, teamBObj, rosterB, { incoming: false }),
      0
    );
    const playerValueInB = fromA.reduce(
      (sum, player) =>
        sum + playerTradeValueForTeam(player, teamBObj, rosterB, { incoming: true }) * tradeNeedMultiplier(player.position, sideB.rosterNeeds),
      0
    );
    const adjustedPickValueA = picksA.reduce(
      (sum, pick) => sum + pickTradeValueForTeam(pick, teamAObj, rosterA),
      0
    );
    const adjustedPickValueB = picksB.reduce(
      (sum, pick) => sum + pickTradeValueForTeam(pick, teamBObj, rosterB),
      0
    );
    const incomingPickValueA = picksB.reduce(
      (sum, pick) => sum + pickTradeValueForTeam(pick, teamAObj, rosterA),
      0
    );
    const incomingPickValueB = picksA.reduce(
      (sum, pick) => sum + pickTradeValueForTeam(pick, teamBObj, rosterB),
      0
    );

    const outgoingValueA = playerValueOutA + adjustedPickValueA;
    const incomingValueA = playerValueInA + incomingPickValueA;
    const outgoingValueB = playerValueOutB + adjustedPickValueB;
    const incomingValueB = playerValueInB + incomingPickValueB;
    const strategyTolerance = (team) => {
      const aggression = session.getLeagueSettings().cpuTradeAggression;
      const aggressionAdj = clamp((aggression - 0.5) * 0.24, -0.12, 0.12);
      const profile = teamTransactionAiProfile(team, teamPlayersAll(session.league, team.id));
      if (team.strategyProfile === "rebuild") {
        return clamp(0.4 + aggressionAdj + profile.tradeToleranceDelta, 0.2, 0.55);
      }
      if (team.strategyProfile === "contender") {
        return clamp(0.25 + aggressionAdj + profile.tradeToleranceDelta, 0.12, 0.4);
      }
      return clamp(0.32 + aggressionAdj + profile.tradeToleranceDelta, 0.15, 0.5);
    };
    const toleranceA = strategyTolerance(teamAObj);
    const toleranceB = strategyTolerance(teamBObj);
    // One shared seam decides for both clubs; an injected `isTradeValueAcceptable`
    // without a receipt shape still works, it just carries no need line.
    const evaluateTradeValue =
      this.strategies.evaluateTradeValue ||
      (isTradeValueAcceptable ? (args) => ({ acceptable: isTradeValueAcceptable(args) }) : evaluateTradeValueDefault);
    const readA = evaluateTradeValue({ outgoing: fromA, incoming: fromB, team: teamAObj, tolerance: toleranceA, ...sideA });
    const readB = evaluateTradeValue({ outgoing: fromB, incoming: fromA, team: teamBObj, tolerance: toleranceB, ...sideB });
    const bandA = readA.tolerance ?? toleranceA;
    const bandB = readB.tolerance ?? toleranceB;
    // The persona read prices players only. Letting it approve a package with
    // picks made an empty player exchange authorize a free first-round pick,
    // or a fair player swap conceal any number of uncompensated picks. Once
    // picks enter the deal, both clubs must accept the complete valuation
    // shown in the receipt. Pure-player trades keep their existing persona
    // rule, and the full package keeps its need premiums and persona tolerance.
    const hasPicks = picksA.length > 0 || picksB.length > 0;
    const aiAcceptableA = (!hasPicks && readA.acceptable) || incomingValueA >= outgoingValueA * (1 - bandA);
    const aiAcceptableB = (!hasPicks && readB.acceptable) || incomingValueB >= outgoingValueB * (1 - bandB);
    const valuation = {
      [teamA]: {
        outgoingValue: outgoingValueA,
        incomingValue: incomingValueA,
        delta: incomingValueA - outgoingValueA,
        tolerance: bandA,
        gmName: sideA.persona?.name || null,
        needRead: readA.needRead || null
      },
      [teamB]: {
        outgoingValue: outgoingValueB,
        incomingValue: incomingValueB,
        delta: incomingValueB - outgoingValueB,
        tolerance: bandB,
        gmName: sideB.persona?.name || null,
        needRead: readB.needRead || null
      }
    };

    if (!aiAcceptableA || !aiAcceptableB) {
      return {
        ok: false,
        error: "Trade rejected by AI valuation.",
        reasonCode: "valuation-failed",
        valuation
      };
    }
    return {
      ok: true,
      teamA,
      teamB,
      plan: this._createPlan(input),
      players: { fromA, fromB },
      picks: { fromA: picksA, fromB: picksB },
      capAfter: {
        [teamA]: capA + outgoingA - incomingA,
        [teamB]: capB + outgoingB - incomingB
      },
      valuation
    };
  }

  commit(input, { offerDecision = null } = {}) {
    // S101 — the trade deadline existed only as UI copy: three surfaces claimed
    // three different windows and told the player the window "shuts", while the
    // engine had no week check at all, so the identical trade was still legal in
    // Week 17 or in the playoffs. Enforced here, at the shared command seam, so
    // CPU front offices obey the same rule the player is shown (the repo's
    // standing rule: authority at the seam, never in GameSession).
    const deadlineRefusal = this._deadlineRefusal();
    if (deadlineRefusal) return deadlineRefusal;

    if (input?.expectedPlanFingerprint) {
      const currentPlan = this._createPlan(input);
      if (currentPlan.fingerprint !== input.expectedPlanFingerprint) {
        return {
          ok: false,
          status: 409,
          reasonCode: "stale-trade-plan",
          error: "The trade changed after evaluation. Re-evaluate before committing.",
          currentPlan
        };
      }
    }
    const result = this.evaluate(input);
    if (!result.ok) return result;
    const { teamA, teamB } = result;
    const fromA = result.players.fromA;
    const fromB = result.players.fromB;
    const picksA = result.picks.fromA;
    const picksB = result.picks.fromB;

    for (const player of fromA) { retainPracticeChargeOnTrade(this.session.league, player); player.teamId = teamB; }
    for (const player of fromB) { retainPracticeChargeOnTrade(this.session.league, player); player.teamId = teamA; }
    for (const pick of picksA) pick.ownerTeamId = teamB;
    for (const pick of picksB) pick.ownerTeamId = teamA;

    this.session.logTransaction({
      type: "trade",
      teamA,
      teamB,
      details: {
        ...(offerDecision ? { offerDecision } : {}),
        fromA: fromA.map((player) => ({ playerId: player.id, player: player.name, capHit: player.contract.capHit })),
        fromB: fromB.map((player) => ({ playerId: player.id, player: player.name, capHit: player.contract.capHit })),
        picksFromA: picksA.map((pick) => ({ id: pick.id, year: pick.year, round: pick.round, originalTeamId: pick.originalTeamId })),
        picksFromB: picksB.map((pick) => ({ id: pick.id, year: pick.year, round: pick.round, originalTeamId: pick.originalTeamId }))
      }
    });
    this.session.logNews(`${teamA} and ${teamB} completed a trade`, {
      teamA,
      teamB,
      playersMoved: fromA.length + fromB.length
    });
    // Rival GM memory (S70): a completed trade with the controlled franchise
    // becomes part of the rival GM's bounded, receipted history.
    const controlledId = this.session.controlledTeamId;
    if (controlledId && (teamA === controlledId || teamB === controlledId)) {
      const rivalId = teamA === controlledId ? teamB : teamA;
      recordRivalGmMemory(this.session.league, rivalId, {
        type: "trade-with-you",
        year: this.session.currentYear,
        week: this.session.currentWeek,
        summary: `Completed a ${fromA.length + fromB.length}-player trade with ${controlledId}.`
      });
    }
    this.strategies.ensureDepthCharts(this.session.league);
    this.strategies.recalculateAllTeamRatings(this.session.league);
    this.session.statBook.reindexPlayers();
    this.session.rebuildLookupIndexes();
    return {
      ok: true,
      teamA,
      teamB,
      movedA: fromA.map((player) => player.id),
      movedB: fromB.map((player) => player.id),
      movedPicksA: picksA.map((pick) => pick.id),
      movedPicksB: picksB.map((pick) => pick.id),
      valuation: result.valuation
    };
  }
}
