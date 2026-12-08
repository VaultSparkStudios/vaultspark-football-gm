import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "../scripts/lib/safe-spawn.mjs";
import path from "node:path";
import { createAgentPlay, fit, listRoutes, outline, PROTOCOL_VERSION, selectPath } from "../ops/agent-play.mjs";

let nextId = 1;
const rpc = (agent, method, params) => agent.handle({ jsonrpc: "2.0", id: nextId++, method, params });
const call = async (agent, name, args = {}) => {
  const response = await rpc(agent, "tools/call", { name, arguments: args });
  const result = response.result;
  let payload = result.content[0].text;
  try { payload = JSON.parse(payload); } catch { /* plain text */ }
  return { isError: result.isError, payload };
};

test("the server speaks the protocol handshake and lists its tools", async () => {
  const agent = createAgentPlay();
  const init = await rpc(agent, "initialize", { protocolVersion: PROTOCOL_VERSION, capabilities: {} });
  assert.equal(init.result.protocolVersion, PROTOCOL_VERSION);
  assert.ok(init.result.capabilities.tools);
  assert.equal(await agent.handle({ jsonrpc: "2.0", method: "notifications/initialized" }), null, "a notification gets no reply");
  const tools = (await rpc(agent, "tools/list")).result.tools;
  assert.deepEqual(tools.map((tool) => tool.name), ["new_league", "get_state", "advance_week", "api_get", "api_post", "list_routes"]);
  for (const tool of tools) assert.equal(tool.inputSchema.type, "object", `${tool.name} declares its input`);
  assert.equal((await rpc(agent, "no/such")).error.code, -32601);
});

test("route discovery reads the live API table, including the routes the tools use", () => {
  const routes = listRoutes();
  const has = (method, route) => routes.some((row) => row.method === method && row.path === route);
  assert.ok(routes.length > 80, `${routes.length} routes`);
  assert.ok(has("POST", "/api/new-league"));
  assert.ok(has("POST", "/api/advance-week"));
  assert.ok(has("GET", "/api/state"));
});

test("an agent cannot act before a league exists, and bad paths are refused before any request", async () => {
  const agent = createAgentPlay();
  const early = await call(agent, "get_state");
  assert.equal(early.isError, true);
  assert.match(early.payload, /new_league/);
  await call(agent, "new_league", { seed: 4242, controlledTeamId: "BUF" });
  for (const bad of ["https://example.test/api/state", "/api/state#x", "/etc/passwd", "/api/a b", "/api/new-league"]) {
    const result = await call(agent, "api_post", { path: bad });
    assert.equal(result.isError, true, bad);
  }
});

test("matched seeds and calls give the same league; the week advances", async () => {
  const play = async () => {
    const agent = createAgentPlay();
    const start = await call(agent, "new_league", { seed: 4242, controlledTeamId: "buf" });
    assert.equal(start.isError, false);
    assert.equal(start.payload.controlledTeamId, "BUF");
    const weekBefore = start.payload.currentWeek;
    const advanced = await call(agent, "advance_week");
    assert.equal(advanced.isError, false, JSON.stringify(advanced.payload).slice(0, 300));
    const state = (await call(agent, "get_state")).payload;
    assert.equal(state.currentWeek, weekBefore + 1);
    return state;
  };
  const [a, b] = [await play(), await play()];
  assert.deepEqual(
    { year: a.currentYear, week: a.currentWeek, phase: a.phase, team: a.controlledTeamId },
    { year: b.currentYear, week: b.currentWeek, phase: b.phase, team: b.controlledTeamId }
  );
});

test("NEGATIVE CONTROL: the agent is refused a move for a club it does not run", async () => {
  const agent = createAgentPlay();
  await call(agent, "new_league", { seed: 4242, controlledTeamId: "BUF" });
  const mine = await call(agent, "api_get", { path: "/api/coaching-market?role=headCoach" });
  assert.equal(mine.isError, false);
  const candidate = mine.payload.candidates[0];
  const foreign = await call(agent, "api_post", {
    path: "/api/coaching-market",
    body: { action: "hire", teamId: "MIA", role: "headCoach", candidateId: candidate.id }
  });
  assert.equal(foreign.isError, true, "another club's front office is not the agent's to run");
});

test("over stdio: one line in, one line out, and game logging never reaches stdout", async () => {
  const child = spawn(process.execPath, [path.resolve("ops/agent-play.mjs")], { stdio: ["pipe", "pipe", "pipe"] });
  const lines = [];
  let buffer = "";
  const done = new Promise((resolve, reject) => {
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      let index;
      while ((index = buffer.indexOf("\n")) >= 0) {
        lines.push(buffer.slice(0, index));
        buffer = buffer.slice(index + 1);
        if (lines.length === 3) resolve();
      }
    });
    child.on("error", reject);
    setTimeout(() => reject(new Error(`timed out with ${lines.length} lines`)), 60_000).unref();
  });
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} })}\n`);
  child.stdin.write("not json\n");
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "new_league", arguments: { seed: 7, controlledTeamId: "BUF" } } })}\n`);
  try {
    await done;
  } finally {
    child.kill();
  }
  const parsed = lines.map((line) => JSON.parse(line));
  assert.equal(parsed[0].id, 1);
  assert.equal(parsed[1].error.code, -32700);
  assert.equal(parsed[2].id, 2);
  assert.equal(parsed[2].result.isError, false);
});

test("answers stay readable: summaries are small, large routes return an outline, select picks a branch", async () => {
  const agent = createAgentPlay();
  const start = await rpc(agent, "tools/call", { name: "new_league", arguments: { seed: 4242, controlledTeamId: "BUF" } });
  assert.ok(start.result.content[0].text.length < 12_000, `state summary is ${start.result.content[0].text.length} characters`);
  const whole = await call(agent, "api_get", { path: "/api/state" });
  assert.equal(whole.payload.tooLarge, true, "the full state is an outline, never cut-off text");
  assert.match(whole.payload.outline.keys.teams, /^list\[\d+\]/);
  const branch = await call(agent, "api_get", { path: "/api/state", select: "cap" });
  assert.equal(typeof branch.payload, "object");
  assert.equal(branch.payload.tooLarge, undefined);
  const missing = await call(agent, "api_get", { path: "/api/state", select: "no.such.key" });
  assert.equal(missing.payload.notFound, "no.such.key");
  const advanced = await rpc(agent, "tools/call", { name: "advance_week", arguments: {} });
  assert.ok(advanced.result.content[0].text.length < 24_000, "a week's answer is a summary, not 1.7 MB of box scores");

  assert.equal(selectPath({ a: [{ b: 5 }] }, "a.0.b"), 5);
  assert.equal(selectPath({ a: 1 }, "a.b.c"), undefined);
  assert.deepEqual(outline([{ x: 1, y: [1, 2] }]).length, 1);
  assert.deepEqual(fit({ small: true }), { small: true });
  assert.equal(fit({ big: "x".repeat(50_000) }).tooLarge, true);
});
