function text(value, fallback = "Not recorded") {
  const normalized = String(value || "").trim();
  return normalized || fallback;
}

function clubName(id, trade, clubsById) {
  return (id === trade.teamA ? trade.teamAName : id === trade.teamB ? trade.teamBName : null) || clubsById.get(id);
}

function assetNames(entries, trade, clubsById) {
  return entries.filter(Boolean).map(entry => {
    if (entry.player || entry.playerId) return entry.player || entry.playerId;
    const legacyPick = /^PICK-(\d+)-(.+)-R(\d+)$/.exec(entry.id || "");
    const year = entry.year ?? legacyPick?.[1];
    const round = entry.round ?? legacyPick?.[3];
    const origin = entry.originalTeamName || clubName(entry.originalTeamId ?? legacyPick?.[2], trade, clubsById);
    const overall = Number.isInteger(entry.overall) && entry.overall > 0 ? `, pick No. ${entry.overall}` : "";
    const pick = [year, round ? `Round ${round}` : null].filter(Boolean).join(" ") || "a draft pick";
    return `${pick}${overall}${origin ? ` (original pick of ${origin})` : ""}`;
  });
}

function weeklyCandidate(entry, seasonYear) {
  const gm = entry.intent?.gmDecision || null;
  const tactic = entry.intent?.tactic || null;
  const observed = [entry.outcome?.result, entry.outcome?.score, entry.outcome?.observed].filter(Boolean);
  const intents = [gm?.label || gm?.summary, tactic?.label || tactic?.intent].filter(Boolean);
  const complete = intents.length > 0 && observed.length > 0;
  return {
    id: entry.id || `weekly-${seasonYear}-${entry.week || 0}`,
    source: "weekly-command",
    sourceLabel: gm && tactic ? "GM choice + weekly plan" : gm ? "GM choice" : "Weekly plan",
    year: Number(entry.year || seasonYear),
    week: Number(entry.week || entry.execution?.completed?.week || 0),
    title: intents.join(" + ") || "Undeclared weekly command",
    declaredIntent: intents.join(" · ") || "No explicit intent was stored.",
    observedEvidence: observed.join(" · ") || "No outcome was recorded.",
    nextAdaptation: text(entry.nextAdaptation, "No next adaptation was stored."),
    evidenceState: complete ? "joined" : "incomplete",
    causalStatus: "non-causal",
    limitations: text(entry.disclaimer, "This record shows what happened and in what order; it does not prove the choice caused the result."),
    gmChoice: Boolean(gm),
    weeklyPlan: Boolean(tactic),
    editorialScore: 60 + (gm ? 14 : 0) + (tactic ? 8 : 0) + (typeof entry.outcome?.aligned === "boolean" ? 8 : 0) + (observed.length ? 6 : 0)
  };
}

function tradeCandidate(entry, seasonYear, teamId, pickOutcomes, clubsById) {
  const details = entry.details || {};
  const decision = details.offerDecision;
  const onClock = entry.type === "draft-trade";
  const fromA = onClock ? [details.livePick].filter(Boolean) : [...(details.fromA || []), ...(details.picksFromA || [])];
  const fromB = onClock ? (details.picksToControlledTeam || []) : [...(details.fromB || []), ...(details.picksFromB || [])];
  const outgoing = entry.teamA === teamId
    ? fromA : fromB;
  const incoming = entry.teamA === teamId
    ? fromB : fromA;
  const rivalId = entry.teamA === teamId ? entry.teamB : entry.teamA;
  const rival = clubName(rivalId, entry, clubsById) || rivalId;
  const isTrade = entry.type === "trade" || onClock;
  const action = decision?.action === "counter" ? "Opened a counter" : decision?.action === "decline" ? "Declined the offer" : "Accepted the offer";
  const observed = isTrade
    ? `Sent ${assetNames(outgoing, entry, clubsById).join(", ") || "no named assets"}; received ${assetNames(incoming, entry, clubsById).join(", ") || "no named assets"}.`
    : "No players or picks moved in this action.";
  const linkedPicks = [...outgoing, ...incoming].map(asset => pickOutcomes.get(asset?.id)).filter(Boolean);
  const lineage = linkedPicks.map(row => `${row.teamName || clubName(row.teamId, entry, clubsById) || "A club"} used pick ${row.pick} in ${row.year} on ${row.player}${row.position ? ` (${row.position})` : ""}.`);
  return {
    id: decision?.offerId || entry.id || `trade-${seasonYear}-${entry.seq || 0}`,
    source: "trade",
    sourceLabel: onClock ? "On-clock trade" : "Trade desk",
    year: Number(entry.year || seasonYear),
    week: Number(entry.week || 0),
    title: decision ? `${action} from ${text(rival, "another club")}` : `Exchange with ${text(rival, "another club")}`,
    declaredIntent: decision ? `${action}.` : "The completed deal is on record; no pre-trade intent was noted.",
    observedEvidence: [observed, decision?.rationale ? `Rival rationale: ${decision.rationale}` : null, ...lineage].filter(Boolean).join(" "),
    careerSubjects: linkedPicks.filter(row => row.playerId && row.player).map(row => ({ id: row.playerId, name: row.player })),
    nextAdaptation: isTrade ? "Track the players and picks in future seasons." : "Reassess the package if the trade desk returns with new terms.",
    evidenceState: decision ? "joined" : "incomplete",
    causalStatus: "non-causal",
    limitations: decision ? "The record links the rival's stated rationale to your action. Future player value is still open." : "The transaction records the assets that changed hands.",
    gmChoice: Boolean(decision),
    weeklyPlan: false,
    editorialScore: 54 + Math.min(12, (outgoing.length + incoming.length) * 2)
  };
}

function draftCandidate(selection, seasonYear) {
  const rating = Number.isFinite(Number(selection.overall)) ? ` · ${selection.overall} OVR` : "";
  const potential = Number.isFinite(Number(selection.potential)) ? ` / ${selection.potential} POT` : "";
  const complete = Boolean(selection.player) && Number.isFinite(Number(selection.pick));
  return {
    id: `draft-${seasonYear}-${selection.pick}-${selection.playerId || selection.player}`,
    source: "draft",
    sourceLabel: "Draft room",
    year: seasonYear,
    week: 0,
    title: `Pick ${selection.pick}: ${text(selection.player, "Unnamed prospect")}`,
    declaredIntent: `Selected ${text(selection.pos, "unknown position")} in round ${selection.round || "?"}${selection.userSelected === true ? " by direct GM call" : selection.userSelected === false ? " by your draft settings" : ""}.`,
    observedEvidence: `Selected${rating}${potential}; career impact is not graded at draft time.`,
    careerSubjects: selection.playerId && selection.player ? [{ id: selection.playerId, name: selection.player }] : [],
    nextAdaptation: "Track role, development, and retained value in later seasons before judging the pick.",
    evidenceState: complete ? "joined" : "incomplete",
    causalStatus: "non-causal",
    limitations: "Draft-day ratings describe the selection, not a future-career verdict.",
    gmChoice: selection.userSelected === true,
    weeklyPlan: false,
    editorialScore: 50 + Math.max(0, 8 - Number(selection.round || 8)) * 3 + (selection.userSelected ? 5 : 0)
  };
}

export function buildArchitectCut({ seasonYear, teamId, architectLedger = [], transactions = [], draftHistory = [], pickOutcomes = [], clubs = [] } = {}) {
  const year = Number(seasonYear);
  const pickIndex = new Map(pickOutcomes.map(row => [row.pickId, row]));
  const clubsById = new Map(clubs.map(club => [club.id, club.name]));
  const weekly = architectLedger.filter((entry) => Number(entry?.year) === year).map((entry) => weeklyCandidate(entry, year));
  const trades = transactions
    .filter((entry) => ["trade", "draft-trade", "trade-offer-decision"].includes(entry?.type) && Number(entry.year) === year && (!teamId || entry.teamA === teamId || entry.teamB === teamId))
    .map((entry) => tradeCandidate(entry, year, teamId, pickIndex, clubsById));
  const draft = (draftHistory.find((entry) => Number(entry?.year) === year)?.selections || [])
    .filter((selection) => !teamId || selection.teamId === teamId)
    .map((selection) => draftCandidate(selection, year));
  const candidates = [...weekly, ...trades, ...draft]
    .sort((left, right) => right.editorialScore - left.editorialScore || right.week - left.week || left.id.localeCompare(right.id));
  const sources = {
    weeklyPlans: weekly.filter((entry) => entry.weeklyPlan).length,
    gmChoices: [...weekly, ...trades, ...draft].filter((entry) => entry.gmChoice).length,
    trades: trades.length,
    draftCalls: draft.length
  };
  const missingSources = Object.entries(sources).filter(([, count]) => count === 0).map(([source]) => source);
  const featured = candidates.slice(0, 3);
  return {
    schemaVersion: "1.0",
    kind: "architect-cut",
    seasonYear: year,
    status: candidates.length >= 3 && missingSources.length === 0 ? "complete" : candidates.length ? "partial" : "incomplete",
    candidatesObserved: candidates.length,
    sources,
    missingSources,
    turningPoints: featured.map((candidate, index) => ({
      ...candidate,
      rank: index + 1,
      whyRanked: "Ranked by how big the decision was and how much was recorded, not by claimed impact."
    })),
    otherTrades: trades.filter((trade) => !featured.includes(trade)).sort((left, right) => right.week - left.week),
    disclaimer: "Architect's Cut joins declared intent to stored outcomes in sequence. It is an editorial evidence review, not a causal model. Gaps in the record stay gaps."
  };
}
