import { DEADLINE_PRACTICE_BRANCHES, DEADLINE_PRACTICE_CASE, DEADLINE_PRACTICE_CRITERIA } from "../../public/lib/deadlinePracticeContract.js";

const SETUP = Object.freeze({ seed: 1442026, startYear: 2026, controlledTeamId: "BUF", mode: "drive" });
const TARGET_ID = "P2026-KC-DL-82492164";
const resultsByEngine = new WeakMap();

/** A versioned, isolated exercise using the same trade authority and simulation as a franchise. */
export function runDeadlinePractice(createSession, choice = null) {
  if (choice !== null && (typeof choice !== "string" || !Object.hasOwn(DEADLINE_PRACTICE_BRANCHES, choice))) {
    return { ok: false, error: "Choose Buy, Counter, or Hold." };
  }
  let cached = resultsByEngine.get(createSession);
  if (!cached) resultsByEngine.set(createSession, cached = new Map());
  if (!cached.has(choice)) {
    const result = calculateDeadlinePractice(createSession, choice);
    if (!result.ok) return result;
    cached.set(choice, result);
  }
  return structuredClone(cached.get(choice));
}

function calculateDeadlinePractice(createSession, choice) {
  const session = createSession(SETUP);
  session.updateLeagueSettings({ tradeDeadlineWeek: 1 });
  const teamId = session.controlledTeamId;
  const target = session.getPlayerById(TARGET_ID);
  const nextYear = session.currentYear + 1;
  const picks = session.getDraftPickAssets(teamId);
  const ask = picks.find(pick => pick.year === nextYear && pick.round === 2 && pick.ownerTeamId === teamId);
  const counter = picks.find(pick => pick.year === nextYear && pick.round === 5 && pick.ownerTeamId === teamId);
  const extension = session.league.players.filter(player => player.teamId === teamId && player.position === "OL" &&
    player.status === "active" && player.contract?.yearsRemaining === 1)
    .sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id))[0];
  if (!target || !ask || !counter || !extension) {
    return { ok: false, error: "This version of the practice league is unavailable." };
  }
  const packageFor = pick => ({ teamA: teamId, teamB: target.teamId, teamAPickIds: [pick.id], teamBPlayerIds: [target.id] });
  const trade = session.services.trades;
  const offered = trade.evaluate(packageFor(ask));
  if (!offered.ok) return { ok: false, error: "The original offer no longer passes this engine version's trade rules." };
  const publicPlayer = player => ({ name: player.name, position: player.position, age: player.age, overall: player.overall });
  const briefing = {
    caseId: DEADLINE_PRACTICE_CASE,
    criteriaVersion: DEADLINE_PRACTICE_CRITERIA,
    team: session.getTeamById(teamId).name,
    rival: session.getTeamById(target.teamId).name,
    player: publicPlayer(target),
    extension: publicPlayer(extension),
    year: session.currentYear,
    nextYear,
    capBefore: session.getTeamCapSummary(teamId).capSpace,
    capWithOffer: offered.capAfter[teamId],
    ownerMandate: session.getTeamById(teamId).owner?.expectation?.mandate || null,
    rounds: { buy: ask.round, counter: counter.round }
  };
  if (choice === null) return { ok: true, briefing };

  const pick = choice === "counter" ? counter : ask;
  let dealStatus = "held";
  if (choice !== "hold") {
    const terms = packageFor(pick);
    const evaluation = choice === "buy" ? offered : trade.evaluate(terms);
    if (evaluation.ok) {
      const commit = trade.commit({ ...terms, expectedPlanFingerprint: evaluation.plan.fingerprint });
      if (!commit.ok) return { ok: false, error: commit.error || "The trade could not be committed." };
      dealStatus = "accepted";
    } else {
      dealStatus = "rejected";
    }
  }
  const capAfterDecision = session.getTeamCapSummary(teamId).capSpace;
  const addedDefender = session.getPlayerById(target.id)?.teamId === teamId;
  const keptSecondRoundPick = session.getDraftPickById(ask.id)?.ownerTeamId === teamId;
  const pickOwner = session.getTeamById(session.getDraftPickById(pick.id).ownerTeamId).name;
  session.advanceWeek();
  const game = session.getRecentBoxScores(teamId, 1)[0];
  if (!game) return { ok: false, error: "The practice game did not produce a result." };
  const atHome = game.homeTeamId === teamId;
  const score = atHome ? game.homeScore : game.awayScore;
  const opponentScore = atHome ? game.awayScore : game.homeScore;
  return {
    ok: true, briefing,
    receipt: {
      id: `${DEADLINE_PRACTICE_CASE}-${choice}`, choice, dealStatus, capAfterDecision, criteriaVersion: DEADLINE_PRACTICE_CRITERIA,
      pick: { year: pick.year, round: pick.round, owner: pickOwner },
      objectives: {
        addedDefender,
        wonGame: score > opponentScore,
        keptSecondRoundPick,
        keptCapRoom: capAfterDecision >= briefing.capBefore
      },
      game: {
        opponent: atHome ? game.awayTeamName : game.homeTeamName,
        score,
        opponentScore
      }
    }
  };
}
