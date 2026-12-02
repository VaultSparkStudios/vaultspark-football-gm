import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { EventEmitter } from "node:events";
import { checkMinifiedEngineParity, runParityWorker } from "../scripts/check-minified-engine-parity.mjs";
import { closeSmokeResources } from "../scripts/lib/smoke-resource-lifecycle.mjs";

class ControlledWorker extends EventEmitter {
  static instances = [];
  constructor(url, options) {
    super(); this.options = options; this.url = url; this.terminated = false;
    ControlledWorker.instances.push(this);
  }
  terminate() {
    this.terminated = true;
    queueMicrotask(() => this.emit("exit", 1));
    return Promise.resolve(1);
  }
}
const result = { digest: "matching-engine", games: 192, phase: "regular-season", week: 17 };

test("a parity message cannot report success before its worker actually exits", async () => {
  ControlledWorker.instances = [];
  let settled = false;
  const promise = runParityWorker("src", { seed: 132, weeks: 16 }, { WorkerClass: ControlledWorker });
  promise.then(() => { settled = true; });
  const [worker] = ControlledWorker.instances;
  worker.emit("message", result);
  await Promise.resolve();
  assert.equal(settled, false);
  worker.emit("exit", 0);
  assert.deepEqual(await promise, result);
  assert.equal(settled, true);
});

test("both unchanged 16-week samples start before either is awaited and both exits are required", async () => {
  ControlledWorker.instances = [];
  const promise = checkMinifiedEngineParity({ WorkerClass: ControlledWorker });
  const [authored, shipped] = ControlledWorker.instances;
  assert.equal(ControlledWorker.instances.length, 2);
  assert.deepEqual([authored.options.workerData.weeks, shipped.options.workerData.weeks], [16, 16]);
  assert.deepEqual([authored.options.workerData.seed, shipped.options.workerData.seed], [132, 132]);
  for (const worker of [authored, shipped]) worker.emit("message", result);
  authored.emit("exit", 0);
  let settled = false; promise.then(() => { settled = true; });
  await Promise.resolve();
  assert.equal(settled, false);
  shipped.emit("exit", 0);
  assert.equal((await promise).ok, true);
});

test("one failed parity worker cancels and awaits its still-running sibling", async () => {
  ControlledWorker.instances = [];
  const promise = checkMinifiedEngineParity({ WorkerClass: ControlledWorker });
  const [authored, shipped] = ControlledWorker.instances;
  const rejection = assert.rejects(promise, /authored simulation failed/);
  authored.emit("error", new Error("authored simulation failed"));
  authored.emit("exit", 1);
  await rejection;
  assert.equal(shipped.terminated, true);
  assert.equal(shipped.listenerCount("exit"), 0, "sibling exit was observed, not abandoned");
});

test("missing results, nonzero exits and explicit cancellation cannot become passing parity", async () => {
  for (const mode of ["missing", "nonzero", "abort"]) {
    ControlledWorker.instances = [];
    const controller = new AbortController();
    const promise = runParityWorker("src", { seed: 132, weeks: 16 }, { WorkerClass: ControlledWorker, signal: controller.signal });
    const rejection = assert.rejects(promise);
    const [worker] = ControlledWorker.instances;
    if (mode === "abort") controller.abort();
    else { if (mode === "nonzero") worker.emit("message", result); worker.emit("exit", mode === "missing" ? 0 : 1); }
    await rejection;
  }
});

test("different digests and an empty simulation remain nonpassing after worker cleanup", async () => {
  for (const variant of [{ ...result, digest: "different-engine" }, { ...result, games: 0 }]) {
    ControlledWorker.instances = [];
    const promise = checkMinifiedEngineParity({ WorkerClass: ControlledWorker });
    const [authored, shipped] = ControlledWorker.instances;
    authored.emit("message", variant.games === 0 ? variant : result);
    shipped.emit("message", variant);
    authored.emit("exit", 0); shipped.emit("exit", 0);
    assert.equal((await promise).ok, false);
  }
});

async function listeningServer() {
  const server = http.createServer((_req, res) => res.end("owned smoke server"));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return server;
}

test("a browser launch failure still closes the already-listening smoke server", async () => {
  const server = await listeningServer();
  await closeSmokeResources({ server, browser: undefined });
  assert.equal(server.listening, false);
});

test("browser teardown failure still closes the smoke server and remains a failure", async () => {
  const server = await listeningServer();
  await assert.rejects(closeSmokeResources({ server, browser: { close: async () => { throw new Error("browser teardown failed"); } } }), /browser teardown failed/);
  assert.equal(server.listening, false);
});
