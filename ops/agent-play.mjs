#!/usr/bin/env node
/**
 * agent-play — let an AI agent run a franchise.
 *
 * A Model Context Protocol server over stdio (JSON-RPC 2.0, one message per
 * line). It holds one league in memory and exposes the same local API the
 * browser game calls, so an agent is bound by exactly the rules a player is:
 * the cap, the trade authority, the team it controls. Nothing is sent anywhere,
 * no model is called, and the same seed with the same calls gives the same
 * league.
 *
 *   node ops/agent-play.mjs            # start the server on stdio
 *
 * Tools: new_league, get_state, advance_week, api_get, api_post, list_routes.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createLocalApiRuntime } from "../src/app/api/localApiRuntime.js";

export const PROTOCOL_VERSION = "2024-11-05";
const RUNTIME_SOURCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/app/api/localApiRuntime.js");
const MAX_RESULT_CHARS = 24_000;
const STATE_KEYS = ["phase", "currentYear", "currentWeek", "seasonsSimulated", "controlledTeamId", "controlledOnBye", "controlledTeam", "cap", "capAlerts", "rosterNeeds", "rosterShortfall", "ownerConfidence", "offseasonPipeline", "freeAgencyWindow", "gmDecisionQueue", "latestGmDecision", "injuryReport"];

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    get length() { return map.size; }
  };
}

/** Every route the local API answers, read from its own source so it cannot drift. */
export function listRoutes(source = fs.readFileSync(RUNTIME_SOURCE, "utf8")) {
  const routes = new Map();
  for (const match of source.matchAll(/method === "(GET|POST|PUT|DELETE)" && pathname === "(\/api\/[a-z0-9/-]+)"/g)) {
    routes.set(`${match[1]} ${match[2]}`, { method: match[1], path: match[2] });
  }
  return [...routes.values()].sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
}

const TOOLS = [
  {
    name: "new_league",
    description: "Start a new league and take control of one club. The same seed always generates the same league.",
    inputSchema: {
      type: "object",
      properties: {
        seed: { type: "integer", description: "League seed. Same seed, same league." },
        controlledTeamId: { type: "string", description: "Club abbreviation to run, for example BUF." },
        startYear: { type: "integer" },
        mode: { type: "string", enum: ["play", "drive", "stat"], description: "Simulation detail; play is fastest per week with full box scores." }
      },
      required: ["seed", "controlledTeamId"]
    }
  },
  { name: "get_state", description: "A short summary: year, week, phase, your club, cap, roster needs, this week's game and recent news. For everything else use api_get on /api/state with select.", inputSchema: { type: "object", properties: {} } },
  {
    name: "advance_week",
    description: "Simulate one week, or step the offseason once. Returns the command receipt, any decision waiting on you, and the new state summary.",
    inputSchema: { type: "object", properties: { body: { type: "object", description: "Optional weekly plan, as the game's Advance Week sends it." } } }
  },
  {
    name: "api_get",
    description: "Read anything a player can see: roster, cap, standings, draft board, trade market. Use list_routes for the paths.",
    inputSchema: { type: "object", properties: { path: { type: "string", description: "A GET route beginning /api/, with any query string." }, select: { type: "string", description: "Optional dotted path into the answer, for example teams.0.roster. Large answers come back as an outline of their keys; select picks one." } }, required: ["path"] }
  },
  {
    name: "api_post",
    description: "Make a front-office move: sign, release, trade, set the depth chart, draft. The game refuses anything a player could not do, including moves for clubs you do not run.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "A POST route beginning /api/." }, body: { type: "object" }, select: { type: "string", description: "Optional dotted path into the answer." } },
      required: ["path"]
    }
  },
  { name: "list_routes", description: "Every route api_get and api_post accept.", inputSchema: { type: "object", properties: {} } }
];

const sizeOf = (value) => JSON.stringify(value ?? null).length;

/** The short answer to "where is my franchise": a few kilobytes out of a 230 KB state. */
export function summarizeState(state) {
  const summary = {};
  for (const key of STATE_KEYS) if (state?.[key] !== undefined) summary[key] = state[key];
  if (Array.isArray(state?.news)) summary.news = state.news.slice(0, 5);
  if (Array.isArray(state?.currentWeekSchedule) && state.controlledTeamId) {
    summary.thisWeek = state.currentWeekSchedule.find((game) => JSON.stringify(game).includes(`"${state.controlledTeamId}"`)) || null;
  }
  return summary;
}

/** Follow "a.b.0.c" into a payload. */
export function selectPath(payload, select) {
  let value = payload;
  for (const part of String(select).split(".").filter(Boolean)) {
    if (value == null || typeof value !== "object") return undefined;
    value = value[part];
  }
  return value;
}

/**
 * What a payload contains, without the payload: every key with its size, and
 * for a list its length and the shape of its first row. An agent reads this,
 * then asks again with `select`.
 */
export function outline(value) {
  if (Array.isArray(value)) {
    const first = value[0];
    return { type: "list", length: value.length, firstRow: first && typeof first === "object" ? outline(first).keys || Object.keys(first) : first ?? null };
  }
  if (value && typeof value === "object") {
    return { type: "object", keys: Object.fromEntries(Object.entries(value).map(([key, child]) => [key, Array.isArray(child) ? `list[${child.length}] ${sizeOf(child)} chars` : `${sizeOf(child)} chars`])) };
  }
  return { type: typeof value, value };
}

/** The payload if it is small enough to read, otherwise its outline. Always valid JSON. */
export function fit(payload, select = null) {
  const picked = select ? selectPath(payload, select) : payload;
  if (select && picked === undefined) return { notFound: select, available: outline(payload) };
  if (sizeOf(picked) <= MAX_RESULT_CHARS) return picked;
  return { tooLarge: true, characters: sizeOf(picked), hint: "Pass select with a dotted path into this outline, for example select: \"teams.0\".", outline: outline(picked) };
}

function toolText(value, isError = false) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return { content: [{ type: "text", text }], isError };
}

/**
 * One agent, one league. `handle(message)` takes a parsed JSON-RPC message and
 * resolves to the response object, or null for a notification.
 */
export function createAgentPlay({ now = (() => { let tick = 0; return () => 1_700_000_000_000 + tick++; })(), currentYear = 2026 } = {}) {
  let runtime = null;
  const fresh = () => createLocalApiRuntime({ storage: createMemoryStorage(), now, currentYear, scheduler: (fn) => fn() });
  const needLeague = () => {
    if (!runtime) throw new Error("No league yet. Call new_league first.");
    return runtime;
  };
  const apiPath = (value) => {
    const text = String(value || "");
    if (!/^\/api\/[A-Za-z0-9/_-]+(\?[^\s#]*)?$/.test(text)) throw new Error("path must begin /api/ and contain no spaces or fragment.");
    return text;
  };

  async function callTool(name, args = {}) {
    if (name === "list_routes") return toolText(listRoutes());
    if (name === "new_league") {
      if (!Number.isSafeInteger(args.seed)) throw new Error("seed must be an integer.");
      runtime = fresh();
      const result = await runtime.request("/api/new-league", {
        method: "POST",
        body: {
          seed: args.seed,
          startYear: Number.isSafeInteger(args.startYear) ? args.startYear : currentYear,
          controlledTeamId: String(args.controlledTeamId || "").toUpperCase(),
          mode: ["play", "drive", "stat"].includes(args.mode) ? args.mode : "play",
          eraProfile: "modern"
        }
      });
      if (!result.ok) { runtime = null; return toolText(result.payload, true); }
      const state = await runtime.request("/api/state");
      return toolText(state.ok ? summarizeState(state.payload) : fit(state.payload), !state.ok);
    }
    if (name === "get_state") {
      const result = await needLeague().request("/api/state");
      return toolText(result.ok ? summarizeState(result.payload) : fit(result.payload), !result.ok);
    }
    if (name === "advance_week") {
      const result = await needLeague().request("/api/advance-week", { method: "POST", body: args.body && typeof args.body === "object" ? args.body : {} });
      if (!result.ok) return toolText(fit(result.payload), true);
      const { results, state, ...rest } = result.payload || {};
      return toolText(fit({ ...rest, gamesPlayed: Array.isArray(results) ? results.length : undefined, state: summarizeState(state) }));
    }
    if (name === "api_get") {
      const result = await needLeague().request(apiPath(args.path));
      return toolText(fit(result.payload, result.ok ? args.select : null), !result.ok);
    }
    if (name === "api_post") {
      const target = apiPath(args.path);
      if (target.startsWith("/api/new-league")) throw new Error("Use new_league to start a league.");
      const result = await needLeague().request(target, { method: "POST", body: args.body && typeof args.body === "object" ? args.body : {} });
      return toolText(fit(result.payload, result.ok ? args.select : null), !result.ok);
    }
    throw new Error(`Unknown tool: ${name}`);
  }

  async function handle(message) {
    const { id, method, params } = message || {};
    const reply = (result) => (id === undefined ? null : { jsonrpc: "2.0", id, result });
    const fail = (code, text) => (id === undefined ? null : { jsonrpc: "2.0", id, error: { code, message: text } });
    if (typeof method !== "string") return fail(-32600, "Invalid request");
    if (method === "initialize") {
      return reply({
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: "franchise-architect-agent-play", version: "1.0.0" },
        instructions: "Call new_league, then read with api_get, act with api_post and move time with advance_week. You run one club under the same rules as a human general manager."
      });
    }
    if (method === "ping") return reply({});
    if (method.startsWith("notifications/")) return null;
    if (method === "tools/list") return reply({ tools: TOOLS });
    if (method === "tools/call") {
      try {
        return reply(await callTool(params?.name, params?.arguments || {}));
      } catch (error) {
        return reply(toolText(String(error?.message || error), true));
      }
    }
    return fail(-32601, `Method not found: ${method}`);
  }

  return { handle, tools: TOOLS };
}

async function main() {
  const agent = createAgentPlay();
  // The game logs to the console; stdout belongs to the protocol.
  console.log = (...parts) => process.stderr.write(`${parts.join(" ")}\n`);
  console.warn = console.log;
  const lines = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  let queue = Promise.resolve();
  lines.on("line", (line) => {
    if (!line.trim()) return;
    queue = queue.then(async () => {
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}\n`);
        return;
      }
      const response = await agent.handle(message);
      if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
