/**
 * dailyChallengePanel.js — Today's League: the day's goal, the score once the
 * first season ends, and the day's shared board.
 *
 * Loaded by weeklyChallengePanel.js only when the league in play is not a
 * weekly one. With Community Stats sharing off nothing is sent and the board is
 * not fetched. With it on, the score is posted as { day, objective, score,
 * handle }; the handle is a callsign picked from a fixed word list, kept in
 * this browser, and can be re-rolled but never typed.
 */
import { showToast } from "./appCore.js";
import { recordClientDiagnostic } from "./clientDiagnostics.js";
import { capabilityMutation, getCommunityParticipation, participantId, statsEndpoint } from "./communityTelemetry.js";
import { challengeObjective, challengeScoreBlocks, formatChallengeScore } from "./weeklyChallengeScoreContract.js";
import { dailyBoardPlace, dailyChallengeStanding, dailyHandleFrom, isDailyHandle, isDayKey, normalizeDailyScore } from "./dailyChallengeContract.js";

const HANDLE_KEY = "franchise-architect-daily-handle:v1";
const POSTED_KEY = "franchise-architect-daily-posted:v1";
const REQUEST_TIMEOUT_MS = 10_000;
let announced = "";

function randomHandle() {
  const words = crypto.getRandomValues(new Uint32Array(1));
  return dailyHandleFrom(words[0]);
}

/** This browser's callsign, made on first use. */
export function dailyHandle({ reroll = false } = {}) {
  let handle = null;
  try { handle = globalThis.localStorage?.getItem(HANDLE_KEY); } catch { /* storage unavailable */ }
  if (reroll || !isDailyHandle(handle)) {
    handle = randomHandle();
    try { globalThis.localStorage?.setItem(HANDLE_KEY, handle); } catch { /* this visit only */ }
  }
  return handle;
}

function postedScore(key) {
  try { return JSON.parse(globalThis.localStorage?.getItem(POSTED_KEY) || "{}")[key] ?? null; } catch { return null; }
}
function rememberPosted(key, value) {
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(POSTED_KEY) || "{}");
    saved[key] = value;
    globalThis.localStorage?.setItem(POSTED_KEY, JSON.stringify(Object.fromEntries(Object.entries(saved).slice(-6))));
  } catch { /* optional */ }
}

/** Post a daily score. Never throws. Returns a status like the weekly post. */
export async function submitDailyScore(entryInput, { now = Date.now(), admitted: stillCurrent = () => true } = {}) {
  if (!getCommunityParticipation() || !stillCurrent()) return { status: "off" };
  const entry = normalizeDailyScore(entryInput, { now });
  if (!entry) return { status: "invalid" };
  const browserId = participantId();
  if (!browserId) return { status: "off" };
  const key = `${browserId}:${entry.day}`;
  if (postedScore(key) === `${entry.score}:${entry.handle}`) return { status: "already-sent" };
  if (typeof fetch !== "function" || globalThis.navigator?.onLine === false) return { status: "failed", reason: "offline" };
  try {
    const admitted = () => stillCurrent() && getCommunityParticipation() && participantId() === browserId;
    const { response } = await capabilityMutation("daily/score", browserId, { schemaVersion: "1.0", participantId: browserId, entry }, {}, admitted);
    if (!response?.ok) return { status: "failed", reason: `http-${response?.status || "unknown"}` };
    rememberPosted(key, `${entry.score}:${entry.handle}`);
    return { status: "sent" };
  } catch { return { status: "failed", reason: "unavailable" }; }
}

/** The day's board, or null when sharing is off or it cannot be reached. */
export async function fetchDailyBoard(day) {
  if (!getCommunityParticipation() || !isDayKey(day) || typeof fetch !== "function") return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(statsEndpoint(`daily/board?day=${encodeURIComponent(day)}`), { mode: "cors", credentials: "omit", signal: controller.signal });
    if (!response.ok) return null;
    const board = await response.json();
    if (board?.day !== day || !challengeObjective(board.objective) || !Array.isArray(board.top)) return null;
    return { ...board, top: board.top.filter((row) => isDailyHandle(row?.handle) && Number.isInteger(row?.score)) };
  } catch { return null; } finally { clearTimeout(timer); }
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "text") node.textContent = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

function line(testid, text) {
  return el("p", { class: "small", dataset: { testid }, text });
}

function boardTable(board, handle) {
  const body = el("tbody", {}, board.top.map((row) => el("tr", row.handle === handle ? { class: "is-user" } : {}, [
    el("td", { text: String(row.rank) }), el("td", { text: row.handle }), el("td", { text: formatChallengeScore(board.objective, row.score) })
  ])));
  return el("table", { class: "table", dataset: { testid: "daily-challenge-board" } }, [
    el("thead", {}, [el("tr", {}, [el("th", { text: "#" }), el("th", { text: "Callsign" }), el("th", { text: "Score" })])]), body
  ]);
}

/**
 * Draw Today's League into `element` for the league described by `meta`.
 * Returns false when the league is not an open daily league (nothing drawn).
 * `current()` is the caller's "this render is still wanted" check.
 */
export async function renderDailyChallenge(meta, element, { teamIds = [], current = () => true } = {}) {
  const standing = dailyChallengeStanding(meta, teamIds);
  if (!standing) return false;
  const goal = el("div", { class: "speedrun-rival", dataset: { testid: "daily-challenge-goal" } }, [el("strong", { text: "Today's League goal: " }), standing.objective.goal]);
  if (standing.state !== "scored") {
    const text = standing.state === "other-setup"
      ? (standing.setupReason === "legacy-setup"
        ? "This older league has no record of its original settings, so this run is not ranked. Start Today's League again for a score."
        : "This run uses different settings or a different club from Today's League, or changed them during play, so it is not ranked. Start Today's League again for a score.")
      : standing.state === "playing"
        ? "Your score is counted when this first season ends. It can be posted for three days."
        : "This league's first season ended before a score could be worked out, so this run has no score.";
    element.replaceChildren(goal, line("daily-challenge-state", text));
    if (standing.state === "playing" && announced !== standing.day) { announced = standing.day; showToast(`Today's League: ${standing.objective.goal}`); }
    return true;
  }

  const scoreText = formatChallengeScore(standing.objective.id, standing.score);
  const result = el("div", { class: "speedrun-stat", dataset: { testid: "daily-challenge-result" } }, [el("strong", { text: "Your score: " }), `${scoreText} `, el("span", { "aria-hidden": "true", text: challengeScoreBlocks(standing.objective.id, standing.score) })]);
  const boardLine = line("daily-challenge-board-line", "");
  boardLine.setAttribute("aria-live", "polite");
  const boardHost = el("div");
  const callsign = el("strong", { dataset: { testid: "daily-challenge-handle" } });
  const reroll = el("button", { class: "btn btn-sm", type: "button", dataset: { testid: "daily-challenge-reroll" }, text: "New Callsign" });
  const identity = el("div", { class: "row compact small" }, ["Listed as ", callsign, reroll]);
  element.replaceChildren(goal, result, identity, boardLine, boardHost);

  const refresh = async ({ rerollHandle = false } = {}) => {
    const handle = dailyHandle({ reroll: rerollHandle });
    callsign.textContent = handle;
    if (!getCommunityParticipation()) {
      identity.hidden = true;
      boardHost.replaceChildren();
      boardLine.textContent = "Turn on Community Stats in Settings to post this score under a callsign and see the day's board. Nothing is sent while it is off.";
      return;
    }
    identity.hidden = false;
    boardLine.textContent = "Checking the day's board…";
    const submission = await submitDailyScore({ day: standing.day, objective: standing.objective.id, score: standing.score, handle }, { admitted: current });
    if (!current()) return;
    const board = await fetchDailyBoard(standing.day);
    if (!current()) return;
    if (!board) {
      boardHost.replaceChildren();
      boardLine.textContent = submission.status === "failed" ? "Could not reach the shared board. Your score is still yours; it will be posted next time." : "Could not reach the shared board right now.";
      return;
    }
    const place = dailyBoardPlace(board, standing.score);
    boardLine.textContent = `${board.gms} ${board.gms === 1 ? "GM has" : "GMs have"} posted a score for ${standing.day}.${place ? ` Yours places ${place}.` : ""} Scores are reported by each browser and are not verified.`;
    boardHost.replaceChildren(boardTable(board, handle));
  };
  reroll.addEventListener("click", () => {
    refresh({ rerollHandle: true }).catch((error) => recordClientDiagnostic({ surface: "challenge", operation: "daily-challenge-reroll", error, severity: "warning" }));
  });
  await refresh();
  return true;
}
