/**
 * Press Conference Quotes — Post-Game Narrative Generator
 *
 * Generates 2–3 coach/GM quote cards from game result data.
 * Pure template-based — deterministic from game state, no AI required.
 * Results are pushed to league.newsLog as type:"press-conference" items.
 *
 * Triggered after each controlled-team game.
 * Quote tones: "confident" | "disappointed" | "analytical" | "fiery" | "humble"
 */

import { initNewsLog } from "./beatReporter.js";
import { getLastPress, recordPress } from "./continuityLedger.js";
import { topGamePerformer } from "../stats/gameImpact.js";
import { openPressQuestion, getLastPressResponse } from "./pressRoom.js";
import { GAME_RESULTS, gameResultFromScores, gameResultLabel } from "../../public/lib/gameOutcome.js";
import { seasonStreak } from "../domain/seasonStreak.js";

// ── Tone assignment ────────────────────────────────────────────────────────────

function getTone(margin, result, streak) {
  if (result === GAME_RESULTS.TIE) return "analytical";
  const isWin = result === GAME_RESULTS.WIN;
  if (isWin && margin >= 21) return "confident";
  if (isWin && streak >= 3)  return "confident";
  if (!isWin && margin >= 21) return "disappointed";
  if (!isWin && streak <= -3) return "fiery";
  if (isWin && margin <= 3)   return "humble";
  if (!isWin && margin <= 3)  return "analytical";
  return isWin ? "humble" : "analytical";
}

// ── Quote banks ────────────────────────────────────────────────────────────────

// Every line below may only restate what the game supplied: the opponent, the
// score, the margin, the week, the top performer from the box score and the
// current streak. A tone is reached by more than one kind of game (a "humble"
// win can be by 3 or by 20; a "confident" one can be a one-point win on a
// streak), so a line that depends on the margin or the streak checks it rather
// than assuming it. The earlier banks said "Four in a row" on any slide of
// three or more, "Close game" after a 17-point loss, "found a way in the
// fourth" without knowing the quarter and "Division teams know who we are"
// without knowing the division.
const ONE_SCORE = 8;
const star = (ctx, withStar, without) => (ctx.topPerformer ? withStar(ctx.topPerformer) : without);
const closeOr = (ctx, close, wide) => (ctx.margin <= ONE_SCORE ? close : wide);

export const QUOTES = {
  confident: [
    (ctx) => `"We came to play football and we did exactly that. ${star(ctx, (name) => `${name} was the difference.`, "The whole group showed up.")} This is what we have been building toward."`,
    (ctx) => `"${ctx.score}. ${ctx.margin >= 21 ? "That is a statement, and the league can read a scoreboard." : "We expected to win and we did."} Nobody in that room is surprised."`,
    (ctx) => `"Credit to the players. ${star(ctx, (name) => `${name} is playing at a different level right now.`, "Nobody took a snap off.")} On to the next one."`,
    (ctx) => `"${ctx.winStreak >= 2 ? `That is ${ctx.winStreak} straight. ` : ""}I am not going to talk us down. We beat ${ctx.opponent} ${ctx.score} and we earned it."`,
    (ctx) => `"Week ${ctx.week} is banked. ${closeOr(ctx, "It was tighter than I wanted, and we still closed it.", `A ${ctx.margin}-point win tells you where this group is.`)} We are not done."`
  ],
  disappointed: [
    (ctx) => `"There is no way to dress up a loss like this. ${ctx.opponent} was the better team today. We will watch the film, find out why, and fix it."`,
    (ctx) => `"We were beaten by ${ctx.margin}. Our execution was nowhere near where it needs to be. I take responsibility for the preparation."`,
    (ctx) => `"${ctx.score}. That does not reflect who we want to be. We have the players. The plan did not hold up and I own that."`,
    (ctx) => `"${ctx.opponent} deserved every point of that. I am not going to stand here and find positives in a ${ctx.margin}-point loss."`,
    (ctx) => `"You can read the score as well as I can. ${star(ctx, (name) => `${name} kept competing and deserved better from the rest of us.`, "Nobody in our building played to the standard.")} That is on me first."`
  ],
  analytical: [
    (ctx) => `"${closeOr(ctx, "One score. There were three or four plays that swung it, and that is the margin in this league.", `We lost by ${ctx.margin}, and I am not going to call that close.`)} ${star(ctx, (name) => `${name} gave us a chance.`, "We gave ourselves chances.")} We did not finish."`,
    (ctx) => `"The scoreboard is what it is: ${ctx.score}. I look at the execution underneath it. There are areas to be proud of and areas to fix."`,
    (ctx) => `"${closeOr(ctx, "A game like that comes down to situations, and we lost too many of them.", `${ctx.opponent} was better over sixty minutes, and the film will show us where.`)} That is fixable."`,
    (ctx) => `"We lost to ${ctx.opponent} in Week ${ctx.week}. I am going to be precise about why before I say anything else, and that starts with the tape."`,
    (ctx) => `"${star(ctx, (name) => `${name} played well enough to win.`, "Parts of that were good enough to win.")} The whole of it was not. ${ctx.score} is a fair result."`
  ],
  fiery: [
    (ctx) => `"This is unacceptable. ${ctx.opponent} wanted it more than us today. I will say it plainly: that cannot happen again. This organisation demands more."`,
    (ctx) => `"${ctx.lossStreak >= 2 ? `${ctx.lossStreak} in a row. That is a pattern.` : "I am not going to wait for this to become a pattern."} Players, coaches, everyone looks in the mirror. Something has to change and it starts Monday."`,
    (ctx) => `"I will be in the film room tonight. There are answers in that tape. We will find them. This group is better than ${ctx.score}."`,
    (ctx) => `"${ctx.lossStreak >= 2 ? `We have not won in ${ctx.lossStreak} weeks` : "We lost"} and I am done explaining it. The next answer comes on the field."`,
    (ctx) => `"Ask me about ${ctx.opponent} and I will tell you they earned it. Ask me about us and I will tell you I am angry. Both are true."`
  ],
  humble: [
    (ctx) => `"A win is a win in this league. ${ctx.opponent} is a well-coached team and they made it hard. We found a way, and that says something about this locker room."`,
    (ctx) => `"We will take it. It was not our cleanest performance. ${star(ctx, (name) => `${name} made the plays when we needed them.`, "Somebody stepped up when it mattered.")}"`,
    (ctx) => `"I will give our players credit: they competed for sixty minutes. We will clean up the film and keep stacking wins."`,
    (ctx) => `"${ctx.score}. ${closeOr(ctx, "That could have gone either way and we know it.", "The margin flatters a few stretches of that game.")} We are happy to be on the right side of it."`,
    (ctx) => `"Week ${ctx.week} goes in the win column. ${star(ctx, (name) => `${name} carried a lot of that.`, "It took all three phases.")} There is plenty to fix before the next one."`
  ]
};

export const TIE_QUOTES = [
  (ctx) => `"${ctx.score} says exactly what happened: neither side finished the job. We earned parts of that result and left parts of it on the field."`,
  (ctx) => `"A tie is its own kind of film. We were good enough not to lose to ${ctx.opponent}, and not sharp enough to beat them. Both truths matter."`,
  () => `"Nobody gets to call that a win or a loss. We move forward with the record we earned and a clear list of what has to improve."`
];

// ── Continuity follow-ups (S29) — the room remembers last week's podium ──────
// Keyed by transition from last week's tone/result to this week's result.

const FOLLOWUP_QUOTES = {
  "promise-kept": [
    (ctx) => `"I stood here last week and told you it wouldn't happen again. ${ctx.score}. It didn't. This locker room answers."`,
    (ctx) => `"Monday I promised a response. That ${ctx.score} against ${ctx.opponent} — that's the response. Hold me to the next one too."`
  ],
  "promise-broken": [
    (ctx) => `"I told you last week this wouldn't happen again, and it did. That's on me. No excuses left in this podium — only work."`,
    (ctx) => `"You can replay my quote from last week. I own every word of it. Two in a row after a promise like that means everything gets reviewed, starting with me."`
  ],
  humbled: [
    (ctx) => `"A week ago I called us a statement team. ${ctx.opponent} just made a statement of their own. That's the league reminding us who we have to be every single week."`,
    (ctx) => `"I was up here talking about who we are after last week's win. Credit ${ctx.opponent} — they read the quote and took it personally."`
  ]
};

/**
 * Which follow-up the room opens with.
 *
 * `lastResponse` is the GM's own answer from last week's podium (S63) and always
 * wins when present: these quote banks say "I stood here last week and told
 * you", and until the GM could actually speak, that line was attributed to words
 * the player never said. The engine-tone path below remains for weeks the GM
 * skipped or for saves that predate the interactive podium.
 */
function followupKey(lastPress, result, lastResponse = null) {
  if (result === GAME_RESULTS.TIE) return null;
  const isWin = result === GAME_RESULTS.WIN;
  if (lastResponse) {
    if (lastResponse.promised) return isWin ? "promise-kept" : "promise-broken";
    if (lastResponse.isWin && lastResponse.posture === "demanding" && !isWin) return "humbled";
    return null;
  }
  if (!lastPress) return null;
  const promised = !lastPress.isWin && (lastPress.tone === "fiery" || lastPress.tone === "disappointed");
  if (promised && isWin) return "promise-kept";
  if (promised && !isWin) return "promise-broken";
  if (lastPress.isWin && lastPress.tone === "confident" && !isWin) return "humbled";
  return null;
}

// The front-office read. These used to claim a pre-game plan ("the matchup
// advantage we identified", "we wanted to attack their secondary early") that
// the game never recorded. They now speak only to the result they can see.
export const ANALYST_QUOTES = [
  (ctx) => `"Looking at the numbers: ${star(ctx, (name) => `${name} was our most productive player`, "no one player decided it")}. ${ctx.result === GAME_RESULTS.WIN ? `We won by ${ctx.margin}.` : ctx.result === GAME_RESULTS.TIE ? "We finished level." : `We lost by ${ctx.margin}.`} The film tells you more than the score does."`,
  (ctx) => `"${ctx.score} against ${ctx.opponent}. ${ctx.result === GAME_RESULTS.WIN ? "The roster we built did its job this week." : ctx.result === GAME_RESULTS.TIE ? "The roster was good enough not to lose and not good enough to win." : "The roster did not have an answer this week, and that is my department."}"`,
  (ctx) => `"One week does not change the plan. ${star(ctx, (name) => `${name} gave us what we pay for.`, "We need more from the top of the roster.")} I judge this over a season, and Week ${ctx.week} is one data point."`,
  (ctx) => `"${ctx.result === GAME_RESULTS.WIN ? "A win buys patience" : ctx.result === GAME_RESULTS.TIE ? "A tie buys nothing" : "A loss costs patience"}, and I know that. My job is to look at ${ctx.opponent} and ask what they had that we did not. I will have that answer before the next game."`
];

// ── Pick a deterministic quote using game seed ─────────────────────────────────

/**
 * FNV-1a over the full quote key.
 *
 * The original seed was `gameId.charCodeAt(0) + gameId.charCodeAt(3) + slot`.
 * Every team code is three characters, so `charCodeAt(3)` was always the hyphen
 * in `${home}-${away}-${week}` and `charCodeAt(0)` was the home team's first
 * letter — the week never entered the seed at all. `BUF-NYJ-3`, `BUF-NYJ-11` and
 * `BUF-MIA-7` all produced seed 111, which is index 0 in every bank. The result
 * was that a franchise saw exactly one quote per tone for its entire history:
 * twelve authored quotes collapsed to five.
 *
 * Determinism was the right goal — replays must stay byte-identical — but it has
 * to come from a hash that actually reads its input.
 */
function quoteHash(key) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function pickQuote(bank, quoteKey, slot) {
  return bank[quoteHash(`${quoteKey}|${slot}`) % bank.length];
}

function pressConferenceId(item, gameId, slot) {
  return `pc-${item.subtype}-${item.year}-${item.week}-${gameId}-${slot}`.replace(/[^a-z0-9_-]+/gi, "-");
}

// ── Main export ────────────────────────────────────────────────────────────────

/**
 * Generate press conference items for the controlled team's game this week.
 *
 * @param {object} league
 * @param {object} weekResult   — from GameSession.advanceWeek()
 * @param {string} controlledTeamId
 * @param {number} year
 */
export function generatePressConference(league, weekResult, controlledTeamId, year) {
  if (!weekResult?.games || !controlledTeamId) return;
  initNewsLog(league);

  const game = weekResult.games.find(
    (g) => g.homeTeamId === controlledTeamId || g.awayTeamId === controlledTeamId
  );
  if (!game) return;

  const isHome   = game.homeTeamId === controlledTeamId;
  const myScore  = isHome ? (game.homeScore ?? 0) : (game.awayScore ?? 0);
  const theirScore = isHome ? (game.awayScore ?? 0) : (game.homeScore ?? 0);
  const opponent = isHome ? game.awayTeamId : game.homeTeamId;
  const result   = gameResultFromScores(myScore, theirScore);
  const isWin    = result === GAME_RESULTS.WIN;
  const isTie    = result === GAME_RESULTS.TIE;
  const margin   = Math.abs(myScore - theirScore);
  const score    = `${myScore}–${theirScore}`;
  const week     = weekResult.week;

  // Streak from team season state
  const team   = league.teams?.find((t) => t.id === controlledTeamId);
  const streak = seasonStreak(team?.season);

  // Find the top performer from the game's real box score.
  //
  // This used to read `game.playerStats[controlledTeamId]`, a shape the simulator
  // has never produced — the returned game object carries no `playerStats` key at
  // all, and the real rows live at `game.boxScore.playerStats.{home,away}` grouped
  // by category. `gameStats` was therefore always undefined, `topPerformer` was
  // always null, and six of the twelve quote templates silently took their
  // degraded branch: "The whole unit showed up." instead of naming the player who
  // actually won the game. It now shares the box score's own impact authority, so
  // the podium and the MVP ballot agree.
  const topPerformer =
    topGamePerformer(game.boxScore, { teamId: controlledTeamId })?.player || null;

  const tone = getTone(margin, result, streak);
  // The streak is read after this game is in the standings, so a count of two
  // or more includes today. Below that there is no streak to speak of.
  const winStreak = streak > 0 ? streak : 0;
  const lossStreak = streak < 0 ? -streak : 0;
  const ctx  = { opponent, score, result, isWin, isTie, margin, topPerformer, week, winStreak, lossStreak };
  const gameId = `${game.homeTeamId}-${game.awayTeamId}-${week}`;
  // The quote key carries every dimension that should vary the room: which game,
  // which season, which week, and what mood the coach is in.
  const quoteKey = `${gameId}|${year}|${week}|${tone}|${result}`;

  const headCoachQ = pickQuote(isTie ? TIE_QUOTES : QUOTES[tone], quoteKey, 0)(ctx);
  const analystQ   = pickQuote(ANALYST_QUOTES, quoteKey, 1)(ctx);

  // Continuity: does the room remember something from last week's podium?
  // The GM's own answer takes precedence over the engine's inferred tone.
  const lastPress = getLastPress(league, { year, week });
  const lastResponse = getLastPressResponse(league, { year, week });
  const fKey = followupKey(lastPress, result, lastResponse);
  const resultLabel = gameResultLabel(result);

  const items = [
    {
      type: "press-conference",
      subtype: "head-coach",
      tone,
      week,
      year,
      headline: `${resultLabel} vs ${opponent} — Week ${week} Post-Game: Head Coach`,
      quote: headCoachQ,
      teamIds: [controlledTeamId],
      score,
      result,
      isWin,
      isTie
    },
    {
      type: "press-conference",
      subtype: "gm-analyst",
      tone: "analytical",
      week,
      year,
      headline: `${resultLabel} vs ${opponent} — Week ${week} Post-Game: GM Analysis`,
      quote: analystQ,
      teamIds: [controlledTeamId],
      score,
      result,
      isWin,
      isTie
    }
  ];

  if (fKey) {
    items.unshift({
      type: "press-conference",
      subtype: "follow-up",
      tone: fKey === "promise-kept" ? "confident" : fKey === "promise-broken" ? "fiery" : "humble",
      week,
      year,
      headline: `Week ${week} Post-Game: The Room Remembers (${fKey.replace(/-/g, " ")})`,
      quote: pickQuote(FOLLOWUP_QUOTES[fKey], quoteKey, 2)(ctx),
      teamIds: [controlledTeamId],
      score,
      isWin,
      isTie,
      result,
      continuity: fKey
    });
  }

  items.forEach((item, index) => {
    league.newsLog.unshift({
      ...item,
      id: pressConferenceId(item, gameId, index)
    });
    if (league.newsLog.length > 50) league.newsLog.length = 50;
  });

  // Remember this podium for next week's room.
  recordPress(league, { year, week, tone, result, isWin, isTie, opponent, score });

  // S63 — and open the question the GM actually gets to answer. The room asks
  // once per controlled-team game; an unanswered question simply expires when
  // the next one opens, which is its own kind of answer.
  openPressQuestion(league, {
    teamId: controlledTeamId,
    year,
    week,
    result,
    isWin,
    isTie,
    margin,
    streak,
    opponent,
    score,
    topPerformer
  });
}
