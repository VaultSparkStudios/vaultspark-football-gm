/**
 * Today's League as a scored challenge: the day's goal, a finished first
 * season's score, the callsign a score is listed under, and the shared board.
 *
 * Pure functions, used by the browser and re-applied by the community service
 * (src/community/dailyContract.js), like the weekly contract. The daily board
 * differs from the weekly one on purpose: it lists the best scores of the day,
 * each beside a callsign. A callsign is two words and a number picked from the
 * lists below, never typed, so the board cannot carry a name or any other text
 * a player wrote.
 *
 * What a browser may send is exactly { day, objective, score, handle }.
 */
import { fnv1a } from "./challengeCodes.js";
import { CHALLENGE_SETUP_VERSION } from "./challengeCodes.js";
import { dailyChallenge, utcDayKey } from "./weeklyChallenge.js";
import { CHALLENGE_OBJECTIVES, hasCompleteChallengeSeason, scoreWeeklyChallenge } from "./weeklyChallengeScoreContract.js";

export const DAILY_SCORE_SCHEMA_VERSION = "1.0";
export const DAILY_BOARD_SIZE = 25;
// A first season takes more than one sitting, so a day stays open for three.
export const DAILY_DAYS_OPEN = 3;
const DAY_KEY_RE = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const DAY_MS = 86_400_000;

const HANDLE_FIRST = Object.freeze(["Iron", "Swift", "Bold", "Quiet", "Lucky", "Steady", "Clever", "Brave", "Rapid", "Golden", "Silver", "Crimson", "Midnight", "Northern", "Southern", "Coastal", "Mountain", "Prairie", "Harbor", "Canyon", "Thunder", "Granite", "Copper", "Cobalt", "Amber", "Scarlet", "Emerald", "Stormy", "Frozen", "Blazing", "Rolling", "Soaring"]);
const HANDLE_SECOND = Object.freeze(["Falcon", "Badger", "Otter", "Bison", "Heron", "Lynx", "Marlin", "Osprey", "Stallion", "Wolverine", "Mustang", "Cougar", "Raven", "Gator", "Ram", "Hornet", "Viper", "Grizzly", "Condor", "Coyote", "Moose", "Hawk", "Pelican", "Bobcat", "Stag", "Terrier", "Kestrel", "Walrus", "Jackal", "Puma", "Crane", "Bulldog"]);
const HANDLE_RE = /^([A-Z][a-z]+) ([A-Z][a-z]+) ([1-9]\d)$/;

export function isDayKey(value) {
  if (typeof value !== "string" || !DAY_KEY_RE.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** The days a score may still be posted for, newest first. */
export function openChallengeDays(now = Date.now()) {
  const time = now instanceof Date ? now.getTime() : Number(now);
  const keys = [];
  // One day ahead as well, so a browser whose clock runs fast is not refused.
  for (let offset = 1; offset > -DAILY_DAYS_OPEN; offset -= 1) {
    const key = utcDayKey(time + offset * DAY_MS);
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

/** The goal for a day such as "2026-12-09". */
export function dailyObjective(dayKey) {
  if (!isDayKey(dayKey)) return null;
  return CHALLENGE_OBJECTIVES[fnv1a(`vsfa-daily-objective:${dayKey}`) % CHALLENGE_OBJECTIVES.length];
}

/** True for a callsign built from the two word lists and a number 10 to 99. */
export function isDailyHandle(value) {
  const match = typeof value === "string" ? HANDLE_RE.exec(value) : null;
  return Boolean(match) && HANDLE_FIRST.includes(match[1]) && HANDLE_SECOND.includes(match[2]);
}

/** A callsign from any whole number; the caller supplies the randomness. */
export function dailyHandleFrom(number) {
  const n = Math.abs(Math.trunc(Number(number))) || 0;
  const first = HANDLE_FIRST[n % HANDLE_FIRST.length];
  const second = HANDLE_SECOND[Math.floor(n / HANDLE_FIRST.length) % HANDLE_SECOND.length];
  const digits = 10 + (Math.floor(n / (HANDLE_FIRST.length * HANDLE_SECOND.length)) % 90);
  return `${first} ${second} ${digits}`;
}

/**
 * Whether a league in play is one of the open daily leagues and is being played
 * the way the daily league sets it up. Same shape and rules as
 * weeklyChallengeForLeague: the recorded setup must match seed, year and club.
 */
export function dailyChallengeForLeague(league, teamIds = [], now = Date.now()) {
  const seed = Number(league?.seed);
  if (!Number.isSafeInteger(seed)) return null;
  const time = now instanceof Date ? now.getTime() : Number(now);
  let challenge = null;
  for (let back = 0; back < DAILY_DAYS_OPEN && !challenge; back += 1) {
    const candidate = dailyChallenge(teamIds, new Date(time - back * DAY_MS));
    if (candidate && candidate.seed === seed) challenge = candidate;
  }
  if (!challenge) return null;
  const club = String(league?.controlledTeamId || "").toUpperCase();
  const setup = league?.challengeSetup;
  const recordedSetup = setup?.version === CHALLENGE_SETUP_VERSION && setup?.eligible === true
    && setup.seed === seed && setup.startYear === Number(league?.startYear) && setup.teamId === club;
  return {
    key: challenge.key,
    teamId: challenge.teamId,
    asSetUp: challenge.teamId === club && Number(league?.startYear) === challenge.startYear && recordedSetup,
    setupReason: !setup ? "legacy-setup" : setup.reason || (recordedSetup ? null : "different-settings")
  };
}

/** Where a league stands in its daily challenge; states as in the weekly one. */
export function dailyChallengeStanding(league, teamIds = [], now = Date.now()) {
  const day = dailyChallengeForLeague(league, teamIds, now);
  const objective = day ? dailyObjective(day.key) : null;
  if (!objective) return null;
  const standing = { day: day.key, objective, state: "other-setup", setupReason: day.setupReason, score: null };
  if (!day.asSetUp) return standing;
  const season = league.firstSeason;
  if (!season) return { ...standing, state: Number(league.currentYear) > Number(league.startYear) ? "unscored" : "playing" };
  const score = String(season.teamId || "").toUpperCase() === day.teamId && hasCompleteChallengeSeason(season)
    ? scoreWeeklyChallenge(objective.id, season) : null;
  return score == null ? { ...standing, state: "unscored" } : { ...standing, state: "scored", score };
}

/** The storable board entry, or null. Anything else on the input is dropped. */
export function normalizeDailyScore(input, { now = Date.now() } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const day = input.day;
  if (!isDayKey(day) || !openChallengeDays(now).includes(day)) return null;
  const objective = dailyObjective(day);
  if (!objective || input.objective !== objective.id) return null;
  if (typeof input.score !== "number" || !Number.isInteger(input.score)) return null;
  if (input.score < objective.min || input.score > objective.max) return null;
  if (!isDailyHandle(input.handle)) return null;
  return { day, objective: objective.id, score: input.score, handle: input.handle };
}

/**
 * The shared board for one day: how many GMs posted, and the best scores with
 * their callsigns, best first. `rows` are { handle, score } in any order; ties
 * keep the order given (the service gives earliest first).
 */
export function summarizeDailyBoard(dayKey, rows) {
  const objective = dailyObjective(dayKey);
  if (!objective) return null;
  const valid = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && isDailyHandle(row.handle) && Number.isInteger(row.score) && row.score >= objective.min && row.score <= objective.max);
  const top = valid
    .map((row, index) => ({ row, index }))
    .sort((a, b) => b.row.score - a.row.score || a.index - b.index)
    .slice(0, DAILY_BOARD_SIZE)
    .map(({ row }, index) => ({ rank: index + 1, handle: row.handle, score: row.score }));
  return { schemaVersion: DAILY_SCORE_SCHEMA_VERSION, day: dayKey, objective: objective.id, gms: valid.length, top };
}

/** 1-based place of a score on a board's listed rows, or null if below them. */
export function dailyBoardPlace(board, score) {
  if (!board || !Array.isArray(board.top) || !Number.isInteger(score)) return null;
  const index = board.top.findIndex((row) => row.score <= score);
  if (index >= 0) return index + 1;
  return board.top.length < DAILY_BOARD_SIZE ? board.top.length + 1 : null;
}
