import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import os from "node:os";
import path from "node:path";
import { createCommunityStatsHandler, createMemoryRateLimiter, SAVE_TRANSFER_MAX_BYTES } from "../src/community/server.js";
import { CommunityStore } from "../src/community/communityStore.js";
import {
  DAILY_BOARD_SIZE, dailyBoardPlace, dailyChallengeForLeague, dailyChallengeStanding, dailyHandleFrom, dailyObjective,
  isDailyHandle, isDayKey, normalizeDailyScore, openChallengeDays, summarizeDailyBoard
} from "../public/lib/dailyChallengeContract.js";
import { dailyChallenge } from "../public/lib/weeklyChallenge.js";
import { CHALLENGE_SETUP_VERSION } from "../public/lib/challengeCodes.js";
import { newTransferCode, normalizeTransferCode, openSnapshot, receiveSnapshot, sealSnapshot, sendSnapshot, transferIdFor } from "../public/lib/saveTransfer.js";

const ORIGIN = "https://playfranchisearchitect.com";
const NOW = Date.UTC(2026, 11, 9, 15);
const DAY = "2026-12-09";
const TEAMS = ["BUF", "MIA", "NE", "NYJ", "KC", "DEN"];
const PARTICIPANT = "browser_identifier_0001";

async function withServer(store, run, options = {}) {
  const capabilities = { issue: () => ({ capability: "cap", expiresAt: "x" }), consume: () => true };
  const server = http.createServer(createCommunityStatsHandler({ store, origins: new Set([ORIGIN]), capabilities, challengeClock: () => NOW, ...options }));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try { await run(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); await once(server, "close"); }
}
/**
 * A small HTTP client for these tests. The runtime shard runs every file in one
 * process, and other files replace or remove `globalThis.fetch` while they run,
 * so a test that talks to a real local server must not depend on that global.
 */
function fetch(url, { method = "GET", headers = {}, body, declaredLength } = {}) {
  return new Promise((resolve, reject) => {
    let answered = false;
    const request = http.request(url, { method, agent: false, headers: { ...headers, ...(declaredLength != null ? { "Content-Length": declaredLength } : body != null ? { "Content-Length": Buffer.byteLength(body) } : {}) } }, (response) => {
      answered = true;
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("error", reject);
      response.on("end", () => {
        const bytes = Buffer.concat(chunks);
        if (declaredLength != null) request.destroy();
        resolve({
          status: response.statusCode,
          ok: response.statusCode >= 200 && response.statusCode < 300,
          headers: { get: (name) => response.headers[String(name).toLowerCase()] ?? null },
          json: async () => JSON.parse(bytes.toString("utf8")),
          arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
        });
      });
    });
    request.on("error", (error) => { if (!answered) reject(error); });
    // `declaredLength` announces a body size and sends none: the service must refuse on the header alone.
    if (declaredLength != null) request.flushHeaders(); else request.end(body ?? undefined);
  });
}
const baseStore = (extra = {}) => ({ health: async () => ({ ok: true }), snapshot: async () => ({}), cache: null, ...extra });

// ---------------------------------------------------------------- contract

test("a day key is a real UTC date, and three days stay open plus one ahead", () => {
  assert.equal(isDayKey("2026-12-09"), true);
  for (const bad of ["2026-02-30", "2026-13-01", "2026-1-01", "20261209", "", null, 20261209]) assert.equal(isDayKey(bad), false, String(bad));
  assert.deepEqual(openChallengeDays(NOW), ["2026-12-10", "2026-12-09", "2026-12-08", "2026-12-07"]);
});

test("a callsign comes only from the word lists; typed text is never one", () => {
  const seen = new Set();
  for (let n = 0; n < 5000; n += 37) { const handle = dailyHandleFrom(n * 7919); assert.equal(isDailyHandle(handle), true, handle); seen.add(handle); }
  assert.ok(seen.size > 100, "callsigns vary");
  for (const bad of ["Iron Falcon", "Iron Falcon 9", "Iron Falcon 100", "iron falcon 47", "Iron Falkon 47", "Bobby Tables 47", "<b>Iron</b> Falcon 47", "Iron Falcon 47 ", 47, null]) {
    assert.equal(isDailyHandle(bad), false, String(bad));
  }
});

test("a daily score is stored only for an open day, that day's goal, a possible score and a listed callsign", () => {
  const objective = dailyObjective(DAY);
  const good = { day: DAY, objective: objective.id, score: objective.max, handle: "Iron Falcon 47", extra: "dropped" };
  assert.deepEqual(normalizeDailyScore(good, { now: NOW }), { day: DAY, objective: objective.id, score: objective.max, handle: "Iron Falcon 47" });
  assert.equal(normalizeDailyScore({ ...good, day: "2026-12-06" }, { now: NOW }), null, "a closed day");
  assert.equal(normalizeDailyScore({ ...good, score: objective.max + 1 }, { now: NOW }), null, "above the goal's range");
  assert.equal(normalizeDailyScore({ ...good, score: 1.5 }, { now: NOW }), null);
  assert.equal(normalizeDailyScore({ ...good, objective: "not-a-goal" }, { now: NOW }), null);
  assert.equal(normalizeDailyScore({ ...good, handle: "My Real Name" }, { now: NOW }), null, "typed text is refused");
});

test("the board lists the best scores first, earliest first on a tie, and drops bad rows", () => {
  const objective = dailyObjective(DAY);
  const rows = [
    { handle: "Iron Falcon 47", score: objective.min + 5 },
    { handle: "Swift Otter 12", score: objective.min + 9 },
    { handle: "Bold Bison 30", score: objective.min + 9 },
    { handle: "typed name", score: objective.min + 9 },
    { handle: "Quiet Heron 55", score: objective.max + 1 }
  ];
  const board = summarizeDailyBoard(DAY, rows);
  assert.equal(board.gms, 3);
  assert.deepEqual(board.top.map((row) => `${row.rank}:${row.handle}`), ["1:Swift Otter 12", "2:Bold Bison 30", "3:Iron Falcon 47"]);
  assert.equal(dailyBoardPlace(board, objective.min + 9), 1);
  assert.equal(dailyBoardPlace(board, objective.min + 6), 3);
  assert.equal(dailyBoardPlace(board, objective.min), 4);
  const many = Array.from({ length: 60 }, (_, i) => ({ handle: dailyHandleFrom(i), score: objective.min + i }));
  assert.equal(summarizeDailyBoard(DAY, many).top.length, DAILY_BOARD_SIZE);
  assert.equal(summarizeDailyBoard("nonsense", rows), null);
});

test("a league counts as Today's League only with the day's seed, club, year and a recorded eligible setup", () => {
  const challenge = dailyChallenge(TEAMS, new Date(NOW));
  const setup = { version: CHALLENGE_SETUP_VERSION, eligible: true, seed: challenge.seed, startYear: challenge.startYear, teamId: challenge.teamId, reason: null };
  const league = { seed: challenge.seed, startYear: challenge.startYear, controlledTeamId: challenge.teamId, currentYear: challenge.startYear, challengeSetup: setup, firstSeason: null };
  assert.equal(dailyChallengeForLeague(league, TEAMS, NOW).asSetUp, true);
  assert.equal(dailyChallengeStanding(league, TEAMS, NOW).state, "playing");
  // Still open two days later, closed on the fourth day.
  assert.equal(dailyChallengeForLeague(league, TEAMS, NOW + 2 * 86_400_000).asSetUp, true);
  assert.equal(dailyChallengeForLeague(league, TEAMS, NOW + 3 * 86_400_000), null);
  assert.equal(dailyChallengeForLeague({ ...league, seed: challenge.seed + 1 }, TEAMS, NOW), null);
  const otherClub = TEAMS.find((id) => id !== challenge.teamId);
  assert.equal(dailyChallengeStanding({ ...league, controlledTeamId: otherClub }, TEAMS, NOW).state, "other-setup");
  assert.equal(dailyChallengeStanding({ ...league, challengeSetup: { ...setup, eligible: false, reason: "different-settings" } }, TEAMS, NOW).state, "other-setup");
  assert.equal(dailyChallengeStanding({ ...league, challengeSetup: undefined }, TEAMS, NOW).setupReason, "legacy-setup");
  const finished = { ...league, currentYear: challenge.startYear + 1, firstSeason: { teamId: challenge.teamId, wins: 11, losses: 6, ties: 0, pointsFor: 420, pointsAgainst: 350, capSpace: 12_000_000 } };
  const standing = dailyChallengeStanding(finished, TEAMS, NOW);
  assert.equal(standing.state, "scored");
  assert.ok(Number.isInteger(standing.score));
  assert.equal(dailyChallengeStanding({ ...finished, firstSeason: null }, TEAMS, NOW).state, "unscored");
});

// ------------------------------------------------------------------ routes

test("the daily score route stores a normalized entry and refuses anything else", async () => {
  const saved = [];
  const store = baseStore({ saveDailyScore: async (id, entry) => { saved.push({ id, entry }); return { accepted: 1, best: entry.score }; }, dailyBoard: async (day) => summarizeDailyBoard(day, saved.map((row) => row.entry)) });
  await withServer(store, async (base) => {
    const objective = dailyObjective(DAY);
    const post = (entry, headers = { Origin: ORIGIN }) => fetch(`${base}/community/v1/daily/score`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify({ schemaVersion: "1.0", participantId: PARTICIPANT, capability: "cap", entry }) });
    const ok = await post({ day: DAY, objective: objective.id, score: objective.min + 3, handle: "Iron Falcon 47", name: "x" });
    assert.equal(ok.status, 202);
    assert.deepEqual(saved[0].entry, { day: DAY, objective: objective.id, score: objective.min + 3, handle: "Iron Falcon 47" });
    assert.equal((await post({ day: DAY, objective: objective.id, score: objective.min + 3, handle: "A Real Name" })).status, 400);
    assert.equal((await post({ day: "2026-11-01", objective: objective.id, score: objective.min, handle: "Iron Falcon 47" })).status, 400);
    assert.equal((await post({ day: DAY, objective: objective.id, score: objective.min, handle: "Iron Falcon 47" }, {})).status, 403, "no browser origin");
    assert.equal(saved.length, 1);
    const board = await (await fetch(`${base}/community/v1/daily/board?day=${DAY}`)).json();
    assert.deepEqual(board.top, [{ rank: 1, handle: "Iron Falcon 47", score: objective.min + 3 }]);
    assert.equal((await fetch(`${base}/community/v1/daily/board?day=2026-11-01`)).status, 400);
  });
});

test("a save transfer is handed back once, byte for byte, and bounded in size and attempts", async () => {
  const held = new Map();
  const store = baseStore({
    putSaveTransfer: async (id, payload) => { if (held.has(id)) { const error = new Error("in use"); error.status = 409; throw error; } held.set(id, payload); return { expiresAt: "2026-12-09T16:00:00.000Z", ttlSeconds: 3600 }; },
    takeSaveTransfer: async (id) => { const payload = held.get(id) || null; held.delete(id); return payload; }
  });
  const id = "0123456789abcdef0123456789abcdef";
  const bytes = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
  await withServer(store, async (base) => {
    const url = `${base}/community/v1/transfer/${id}`;
    const put = (body, headers = { Origin: ORIGIN }) => fetch(url, { method: "POST", headers: { "Content-Type": "application/octet-stream", ...headers }, body });
    assert.equal((await put(bytes, {})).status, 403, "no browser origin");
    assert.equal((await put(Buffer.alloc(8))).status, 400, "too small to be an encrypted save");
    const created = await put(bytes);
    assert.equal(created.status, 201);
    assert.equal((await created.json()).ttlSeconds, 3600);
    assert.equal((await put(bytes)).status, 409, "an identifier in use is not overwritten");
    assert.equal((await fetch(`${base}/community/v1/transfer/NOT-AN-ID`)).status, 404);
    const first = await fetch(url);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get("cache-control"), "no-store");
    assert.deepEqual(Buffer.from(await first.arrayBuffer()), bytes);
    assert.equal((await fetch(url)).status, 404, "a second collection finds nothing");
    const big = await fetch(url, { method: "POST", headers: { "Content-Type": "application/octet-stream", Origin: ORIGIN }, declaredLength: SAVE_TRANSFER_MAX_BYTES + 1 });
    assert.equal(big.status, 413);
  });
  // Guessing identifiers is rate-limited per address.
  await withServer(store, async (base) => {
    const statuses = [];
    for (let i = 0; i < 4; i += 1) statuses.push((await fetch(`${base}/community/v1/transfer/${String(i).padStart(32, "a")}`)).status);
    assert.deepEqual(statuses, [404, 404, 429, 429]);
  }, { transferDownloadRateLimit: createMemoryRateLimiter({ limit: 2, windowMs: 3_600_000 }) });
});

// ------------------------------------------------------------------- store

class Pool {
  constructor() { this.calls = []; this.transfers = new Map(); this.daily = []; }
  async connect() {
    return { query: this.query.bind(this), release: () => this.calls.push("RELEASE") };
  }
  async query(sql, params = []) {
    this.calls.push(sql);
    if (/^(BEGIN\b|COMMIT$|ROLLBACK$|SET LOCAL lock_timeout|LOCK TABLE )/.test(sql)) return { rows: [], rowCount: 0 };
    if (/CREATE SCHEMA|CREATE TABLE/.test(sql)) { this.schemaSql = sql; return { rows: [], rowCount: 0 }; }
    if (/^DELETE FROM community_stats\.save_transfers WHERE expires_at < now\(\)/.test(sql)) return { rows: [], rowCount: 0 };
    if (/count\(\*\)::int AS count, coalesce\(sum\(octet_length/.test(sql)) return { rows: [{ count: this.transfers.size, bytes: [...this.transfers.values()].reduce((a, b) => a + b.length, 0) }] };
    if (/^INSERT INTO community_stats\.save_transfers/.test(sql)) {
      if (this.transfers.has(params[0])) return { rows: [], rowCount: 0 };
      this.transfers.set(params[0], params[1]);
      return { rows: [{ expires_at: new Date(NOW + params[2] * 1000) }], rowCount: 1 };
    }
    if (/^DELETE FROM community_stats\.save_transfers WHERE transfer_id=\$1 AND expires_at >= now\(\) RETURNING payload/.test(sql)) {
      const payload = this.transfers.get(params[0]);
      this.transfers.delete(params[0]);
      return payload ? { rows: [{ payload }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (/^INSERT INTO community_stats\.daily_scores/.test(sql)) {
      const existing = this.daily.find((row) => row.hash === params[0] && row.day === params[1]);
      if (existing) { existing.score = Math.max(existing.score, params[3]); existing.handle = params[4]; return { rows: [{ score: existing.score }], rowCount: 1 }; }
      this.daily.push({ hash: params[0], day: params[1], objective: params[2], score: params[3], handle: params[4] });
      return { rows: [{ score: params[3] }], rowCount: 1 };
    }
    if (/^SELECT handle, score FROM community_stats\.daily_scores/.test(sql)) {
      return { rows: this.daily.filter((row) => row.day === params[0] && row.objective === params[1]).sort((a, b) => b.score - a.score).slice(0, params[2]) };
    }
    if (/^SELECT count\(\*\)::int AS count FROM community_stats\.daily_scores/.test(sql)) return { rows: [{ count: this.daily.filter((row) => row.day === params[0] && row.objective === params[1]).length }] };
    if (/^DELETE FROM community_stats\.daily_scores WHERE participant_hash/.test(sql)) { const before = this.daily.length; this.daily = this.daily.filter((row) => row.hash !== params[0]); return { rowCount: before - this.daily.length }; }
    if (/^DELETE FROM/.test(sql)) return { rows: [], rowCount: 0 };
    if (sql === "SELECT 1") return { rows: [{}] };
    throw new Error(`unhandled SQL: ${sql.slice(0, 80)}`);
  }
  on() {}
  async end() {}
}

function realStore(pool) {
  const store = new CommunityStore({ pool, clock: () => new Date(NOW), keyPath: path.join(os.tmpdir(), `fa-daily-transfer-test-${Math.random().toString(36).slice(2)}`, "pepper") });
  store.pepper = "test-pepper";
  store.lastCleanupAt = NOW;
  return store;
}

test("the store adds version 5 without altering or dropping anything, and reports it", async () => {
  const pool = new Pool();
  const store = realStore(pool);
  assert.equal((await store.health()).schemaVersion, 5);
  assert.match(pool.schemaSql, /CREATE TABLE IF NOT EXISTS community_stats\.daily_scores/);
  assert.match(pool.schemaSql, /CREATE TABLE IF NOT EXISTS community_stats\.save_transfers/);
  assert.match(pool.schemaSql, /schema_migrations\(version\) VALUES \(5\) ON CONFLICT DO NOTHING/);
  assert.doesNotMatch(pool.schemaSql, /\b(DROP|ALTER|TRUNCATE)\b/);
});

test("the store keeps a browser's best daily score, lists the board, and deletes the entry on request", async () => {
  const pool = new Pool();
  const store = realStore(pool);
  const objective = dailyObjective(DAY);
  await store.saveDailyScore(PARTICIPANT, { day: DAY, objective: objective.id, score: objective.min + 4, handle: "Iron Falcon 47" });
  const again = await store.saveDailyScore(PARTICIPANT, { day: DAY, objective: objective.id, score: objective.min + 2, handle: "Swift Otter 12" });
  assert.equal(again.best, objective.min + 4, "a lower score does not replace the best");
  await store.saveDailyScore("browser_identifier_0002", { day: DAY, objective: objective.id, score: objective.min + 8, handle: "Bold Bison 30" });
  const board = await store.dailyBoard(DAY);
  assert.equal(board.gms, 2);
  assert.deepEqual(board.top.map((row) => row.handle), ["Bold Bison 30", "Swift Otter 12"]);
  assert.equal(pool.daily.every((row) => /^[0-9a-f]{64}$/.test(row.hash)), true, "only a keyed hash of the browser code is stored");
  await store.deleteParticipant(PARTICIPANT);
  assert.deepEqual((await store.dailyBoard(DAY)).top.map((row) => row.handle), ["Bold Bison 30"]);
});

test("the store hands a transfer back once and refuses a second use of an identifier", async () => {
  const pool = new Pool();
  const store = realStore(pool);
  const id = "f".repeat(32);
  const put = await store.putSaveTransfer(id, Buffer.from("encrypted-bytes"));
  assert.equal(put.ttlSeconds, 3600);
  assert.deepEqual(pool.calls.slice(-2), ["COMMIT", "RELEASE"]);
  await assert.rejects(() => store.putSaveTransfer(id, Buffer.from("other")), (error) => error.status === 409);
  assert.deepEqual(pool.calls.slice(-2), ["ROLLBACK", "RELEASE"]);
  assert.equal((await store.takeSaveTransfer(id)).toString(), "encrypted-bytes");
  assert.equal(await store.takeSaveTransfer(id), null);
});

test("the store refuses new transfers once it holds its limit", async () => {
  const pool = new Pool();
  const store = realStore(pool);
  for (let i = 0; i < 64; i += 1) pool.transfers.set(String(i).padStart(32, "0"), Buffer.alloc(4));
  await assert.rejects(() => store.putSaveTransfer("e".repeat(32), Buffer.alloc(100)), (error) => error.status === 503);
});

// ------------------------------------------------------------ browser side

test("a transfer code is 12 unambiguous characters and the service identifier does not contain it", async () => {
  const code = newTransferCode();
  assert.match(code, /^[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/);
  assert.equal(normalizeTransferCode(` ${code.toLowerCase()} `), code.replaceAll("-", ""));
  for (const bad of ["", "K7QM-2XHD", "K7QM-2XHD-9RT1", "K7QM-2XHD-9RTBB", null]) assert.equal(normalizeTransferCode(bad), null, String(bad));
  const id = await transferIdFor(normalizeTransferCode(code));
  assert.match(id, /^[0-9a-f]{32}$/);
  assert.notEqual(id, await transferIdFor(normalizeTransferCode(newTransferCode())));
});

test("a save sealed in one browser opens in another with the code, and with nothing else", async () => {
  const snapshot = { schemaVersion: 4, league: { teams: Array.from({ length: 40 }, (_, i) => ({ id: `T${i}`, name: "Club ".repeat(20) })) }, note: "héllo ✓" };
  const code = normalizeTransferCode(newTransferCode());
  const sealed = await sealSnapshot(snapshot, code);
  assert.ok(sealed.length < JSON.stringify(snapshot).length, "compressed before encryption");
  assert.equal(Buffer.from(sealed).includes(Buffer.from("Club")), false, "no readable save text in what is uploaded");
  assert.deepEqual(await openSnapshot(sealed, code), snapshot);
  await assert.rejects(() => openSnapshot(sealed, normalizeTransferCode(newTransferCode())), /could not be opened with that code/);
  const tampered = sealed.slice(); tampered[tampered.length - 1] ^= 1;
  await assert.rejects(() => openSnapshot(tampered, code), /could not be opened/);
  await assert.rejects(() => openSnapshot(new Uint8Array(40), code), /not a save from this game/);
});

test("send and receive travel through the real service routes and the service never sees the code", async () => {
  const held = new Map();
  const seenPaths = [];
  const store = baseStore({
    putSaveTransfer: async (id, payload) => { held.set(id, payload); return { expiresAt: "2026-12-09T16:00:00.000Z", ttlSeconds: 3600 }; },
    takeSaveTransfer: async (id) => { const payload = held.get(id) || null; held.delete(id); return payload; }
  });
  await withServer(store, async (base) => {
    const endpoint = `${base}/community/v1/`;
    const fetchImpl = (url, init = {}) => { seenPaths.push(String(url)); return fetch(url, { ...init, headers: { ...(init.headers || {}), Origin: ORIGIN } }); };
    const snapshot = { schemaVersion: 4, league: { name: "Test League", year: 2026 } };
    const sent = await sendSnapshot(snapshot, { endpoint, fetchImpl });
    assert.match(sent.code, /^.{4}-.{4}-.{4}$/);
    assert.equal(seenPaths.some((path) => path.includes(sent.code.replaceAll("-", ""))), false);
    assert.equal(Buffer.concat([...held.values()]).includes(Buffer.from("Test League")), false);
    assert.deepEqual(await receiveSnapshot(sent.code.toLowerCase(), { endpoint, fetchImpl }), snapshot);
    await assert.rejects(() => receiveSnapshot(sent.code, { endpoint, fetchImpl }), /No save is waiting under that code/);
    await assert.rejects(() => receiveSnapshot("nope", { endpoint, fetchImpl }), /12 letters and numbers/);
    const interruptedDownload = async () => new Response(new ReadableStream({
      start(controller) { controller.error(new Error("Connection closed during download.")); }
    }));
    await assert.rejects(() => receiveSnapshot(sent.code, { endpoint, fetchImpl: interruptedDownload }), /Make a new code.*Export Snapshot/);
  });
});
