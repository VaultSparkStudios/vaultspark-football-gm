import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { gzipSync, gunzipSync } from "node:zlib";
import { GameSession } from "../src/runtime/GameSession.js";
import { createSession, createSessionFromSnapshot } from "../src/runtime/bootstrap.js";
import { main, parseArgs, sourceFingerprint, INCOMPLETE_EXIT_CODE } from "../src/data/scripts/verifyRealism.js";

const json = value => JSON.parse(JSON.stringify(value));
function withoutTimes(value) {
  if (Array.isArray(value)) return value.map(withoutTimes);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== "generatedAt").map(([key, val]) => [key, withoutTimes(val)]));
  return value;
}
function comparableReport(value) {
  const report = withoutTimes(value);
  // Restoring compact snapshots materializes derived numeric fields. The scan
  // must report its real node counts, while its status/issues and every measured
  // football/progression result remain identical across an interruption.
  delete report.numericIntegrity.simulated.inspectedNodes;
  delete report.numericIntegrity.simulated.inspectedNumbers;
  return report;
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(tmpdir(), "fa-realism-checkpoint-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const checkpoint = path.join(root, "checkpoint.gz"), progress = path.join(root, "progress.json"), report = path.join(root, "report.json");
  return { root, checkpoint, progress, report, args: ["--seasons", "3", "--seed", "2026", "--startYear", "2026",
    "--max-seasons-per-run", "1", "--checkpoint", checkpoint, "--progress", progress, "--outFile", report] };
}

test("an interrupted continuous career resumes the same RNG streams and original progression baseline", t => {
  const source = createSession({ seed: 13497, startYear: 2026 });
  const initial = json(source.toSnapshot());
  t.mock.method(GameSession.prototype, "simulateOneSeason", function ({ runOffseasonAfter }) {
    assert.equal(runOffseasonAfter, true);
    this.rng.next();
    this.rngStreams.stream("checkpoint-parity").next();
    this.statBook.teamSeasonArchive.push({ year: this.startYear + this.seasonsSimulated });
    // The lightweight loop test changes the archive and stream state only.
    // Calendar advancement belongs to the real-season integration test below:
    // changing the year without its offseason would invite legacy-save repair.
    this.seasonsSimulated += 1;
  });
  let uninterruptedCheckpoint;
  const uninterrupted = source.runRealismVerification({ seasons: 4, onCheckpoint: state => { uninterruptedCheckpoint = json(state); } });
  let checkpoint;
  const interruptedSource = createSessionFromSnapshot(json(initial));
  assert.throws(() => interruptedSource.runRealismVerification({ seasons: 4, onCheckpoint: state => {
    checkpoint = json(state);
    throw new Error("simulated process interruption");
  } }), /process interruption/);
  assert.equal(checkpoint.completedSeasons, 1);
  assert.equal(interruptedSource.lastRealismVerificationReport, null);
  assert.equal(interruptedSource.realismVerificationHistory.length, 0);
  assert.equal(interruptedSource.currentYear, 2026);
  const segment = createSessionFromSnapshot(json(initial)).runRealismVerification({ seasons: 4, checkpoint,
    maxSeasons: 1, onCheckpoint: state => { checkpoint = json(state); } });
  assert.deepEqual(segment, { kind: "realism-verification-progress", status: "incomplete", authoritative: false,
    completedSeasons: 2, totalSeasons: 4 });
  const resumed = createSessionFromSnapshot(json(initial)).runRealismVerification({ seasons: 4, checkpoint,
    onCheckpoint: state => { checkpoint = json(state); } });
  assert.equal(resumed.progression.observedSeasons, 4);
  assert.deepEqual(comparableReport(resumed), comparableReport(uninterrupted));
  assert.equal(checkpoint.snapshot.rngSeed, uninterruptedCheckpoint.snapshot.rngSeed);
  assert.deepEqual(checkpoint.snapshot.rngStreams, uninterruptedCheckpoint.snapshot.rngStreams);
  for (const invalid of [
    { ...checkpoint, completedSeasons: 1.5 }, { ...checkpoint, completedSeasons: 5 },
    { ...checkpoint, seasons: 3 }, { ...checkpoint, shiftedSeed: 99 },
    { ...checkpoint, sourceSignature: "another baseline" }
  ]) assert.throws(() => createSessionFromSnapshot(json(initial)).runRealismVerification({ seasons: 4, checkpoint: invalid }), /does not match/);
});

function fakeRuntime({ failAfterCheckpoint = false } = {}) {
  const make = snapshot => ({
    toSnapshot: () => snapshot,
    runRealismVerification({ seasons, checkpoint, maxSeasons, onCheckpoint }) {
      const completedSeasons = Math.min(seasons, (checkpoint?.completedSeasons || 0) + (maxSeasons || seasons));
      onCheckpoint({ completedSeasons, snapshot: { currentYear: 2026 + completedSeasons } });
      if (failAfterCheckpoint) throw new Error("forced failure after a durable season");
      return completedSeasons < seasons ? { status: "incomplete" } : {
        simulatedYears: [2026, 2027, 2028], progression: { observedSeasons: seasons }, statusSummary: {}
      };
    }
  });
  return { create: () => make({ baseline: "original population" }), restore: snapshot => {
    assert.deepEqual(snapshot, { baseline: "original population" });
    return make(snapshot);
  }, fingerprint: () => "source-a", log: () => {}, now: () => "2026-12-02T00:00:00Z" };
}

test("CLI checkpoint transfers exit incomplete until the complete continuous report exists", t => {
  const f = fixture(t), runtime = fakeRuntime();
  fs.writeFileSync(f.report, "stale completed report");
  assert.equal(main(f.args, runtime), INCOMPLETE_EXIT_CODE);
  assert.equal(fs.existsSync(f.report), false);
  let p = JSON.parse(fs.readFileSync(f.progress));
  assert.equal(p.status, "incomplete");
  assert.equal(p.authoritative, false);
  assert.equal(p.completedSeasons, 1);
  assert.equal(main([...f.args, "--resume"], runtime), INCOMPLETE_EXIT_CODE);
  assert.equal(main([...f.args, "--resume"], runtime), 0);
  const report = JSON.parse(fs.readFileSync(f.report));
  assert.equal(report.execution.status, "complete");
  assert.equal(report.execution.completedSeasons, 3);
  assert.equal(report.execution.continuousCareer, true);
  assert.equal(report.execution.configuration.seed, 2026);
  assert.equal(report.execution.configuration.startYear, 2026);
  assert.equal(JSON.parse(fs.readFileSync(f.progress)).authoritative, false);
  assert.deepEqual(report.simulatedYears, [2026, 2027, 2028]);
});

test("CLI refuses corruption, wrong code, changed seed/window/profile and wrong revision before restoration", t => {
  const f = fixture(t), runtime = fakeRuntime();
  main(f.args, runtime);
  const bytes = fs.readFileSync(f.checkpoint);
  const noRestore = { ...runtime, restore: () => assert.fail("invalid checkpoint must not reach the engine") };
  assert.throws(() => main([...f.args, "--resume"], { ...noRestore, fingerprint: () => "source-b" }), /does not match/);
  for (const [flag, value] of [["--seed", "7"], ["--seasons", "4"], ["--startYear", "2027"]]) {
    const changed = [...f.args]; changed[changed.indexOf(flag) + 1] = value;
    assert.throws(() => main([...changed, "--resume"], noRestore), /does not match/);
  }
  assert.throws(() => main([...f.args, "--resume", "--source-revision", "a".repeat(40)], noRestore), /does not match/);
  const profile = path.join(f.root, "profile.json"); fs.writeFileSync(profile, "{}");
  assert.throws(() => main([...f.args, "--resume", "--realismProfilePath", profile], noRestore), /does not match/);
  const altered = JSON.parse(gunzipSync(bytes)); altered.body.simulation.completedSeasons = 3;
  fs.writeFileSync(f.checkpoint, gzipSync(JSON.stringify(altered)));
  assert.throws(() => main([...f.args, "--resume"], noRestore), /does not match/);
  fs.writeFileSync(f.checkpoint, "not gzip");
  assert.throws(() => main([...f.args, "--resume"], noRestore), /unreadable or corrupt/);
});

test("a failed segment retains its durable checkpoint and cannot leave a final report", t => {
  const f = fixture(t);
  assert.throws(() => main(f.args, fakeRuntime({ failAfterCheckpoint: true })), /forced failure/);
  assert.equal(fs.existsSync(f.checkpoint), true);
  assert.equal(fs.existsSync(f.report), false);
  const p = JSON.parse(fs.readFileSync(f.progress));
  assert.equal(p.status, "failed");
  assert.equal(p.authoritative, false);
  assert.equal(p.completedSeasons, 1);
});

test("source identity changes with engine/profile bytes and dependencies, not timestamps", t => {
  const { root } = fixture(t);
  fs.mkdirSync(path.join(root, "src"));
  fs.mkdirSync(path.join(root, "public", "lib"), { recursive: true });
  fs.writeFileSync(path.join(root, "public", "lib", "challengeCodes.js"), "shared engine contract");
  fs.writeFileSync(path.join(root, "src", "engine.js"), "one");
  fs.writeFileSync(path.join(root, "src", "profile.json"), "{}");
  fs.writeFileSync(path.join(root, "package.json"), "{}");
  fs.writeFileSync(path.join(root, "package-lock.json"), "{}");
  const a = sourceFingerprint(root);
  fs.utimesSync(path.join(root, "src", "engine.js"), new Date(), new Date());
  assert.equal(sourceFingerprint(root), a);
  for (const file of ["src/engine.js", "src/profile.json", "public/lib/challengeCodes.js", "package-lock.json"]) {
    const before = sourceFingerprint(root);
    fs.appendFileSync(path.join(root, file), " ");
    assert.notEqual(sourceFingerprint(root), before);
  }
});

test("segment options fail closed and help never starts the simulation", () => {
  for (const args of [["--seasons", "0"], ["--seasons", "31"], ["--seasons", "1.5"], ["--resume"],
    ["--max-seasons-per-run", "4"], ["--outFile", "same", "--progress", "same"], ["--unknown", "x"]]) {
    assert.throws(() => parseArgs(args));
  }
  assert.equal(main(["--help"], { create: () => assert.fail("help must not create a league"), log: () => {} }), 0);
});

test("one real season can be read back and continue the next week without changing results or RNG streams", t => {
  const source = createSession({ seed: 134071, startYear: 2026 });
  const initial = json(source.toSnapshot());
  let liveClone;
  const simulate = GameSession.prototype.simulateOneSeason;
  t.mock.method(GameSession.prototype, "simulateOneSeason", function (options) {
    liveClone = this;
    return simulate.call(this, options);
  });
  let checkpoint;
  const report = source.runRealismVerification({ seasons: 1, onCheckpoint: state => { checkpoint = json(state); } });
  assert.equal(checkpoint.completedSeasons, 1);
  const replay = createSessionFromSnapshot(json(initial)).runRealismVerification({ seasons: 1, checkpoint });
  assert.deepEqual(comparableReport(replay), comparableReport(report));
  assert.equal(replay.simulatedYears.length, 1);
  assert.equal(replay.numericIntegrity.status, "pass");
  const restoredClone = createSessionFromSnapshot(json(checkpoint.snapshot));
  assert.equal(restoredClone.rng.seed, liveClone.rng.seed);
  assert.deepEqual(restoredClone.rngStreams.toSnapshot(), liveClone.rngStreams.toSnapshot());
  assert.deepEqual(json(restoredClone.advanceWeek()), json(liveClone.advanceWeek()));
  assert.equal(restoredClone.rng.seed, liveClone.rng.seed);
  assert.deepEqual(restoredClone.rngStreams.toSnapshot(), liveClone.rngStreams.toSnapshot());
});

test("raw corruption survives serialization, omitted warehouse and completed-checkpoint replay", t => {
  const source = createSession({ seed: 13501, startYear: 2026 });
  t.mock.method(GameSession.prototype, "simulateOneSeason", function () {
    this.statBook.warehouse.rawProbe = NaN;
    this.league.teams[0].rawProbe = Infinity;
    this.seasonsSimulated += 1;
  });
  let checkpoint;
  const report = source.runRealismVerification({ seasons: 1, seedOffset: 9973, onCheckpoint: value => { checkpoint = json(value); } });
  assert.equal(checkpoint.schemaVersion, "2.0");
  assert.equal(checkpoint.snapshot.statBook?.warehouse, undefined);
  assert.equal(report.numericIntegrity.simulated.issueCount, 2);
  assert.equal(checkpoint.rawNumericCoverage.seasons[0].scan.status, "fail");
  const replay = source.runRealismVerification({ seasons: 1, seedOffset: 9973, checkpoint });
  assert.equal(replay.numericIntegrity.status, "fail");
  assert.deepEqual(replay.numericIntegrity.simulated, report.numericIntegrity.simulated);
  assert.equal(replay.numericIntegrity.simulated.coveredSeasons, 1);
  for (const change of [coverage => coverage.seasons.pop(), coverage => { coverage.seasons[0].season = 2; },
    coverage => { coverage.seasons[0].scan.status = "pass"; }, coverage => { coverage.seasons[0].scan.inspectedNodes = null; },
    coverage => { delete coverage.seasons[0]; }, coverage => { delete coverage.seasons[0].scan.issues[0]; }]) {
    const invalid = json(checkpoint); change(invalid.rawNumericCoverage);
    assert.throws(() => source.runRealismVerification({ seasons: 1, seedOffset: 9973, checkpoint: invalid }), /raw numeric coverage/);
  }
});

test("missing legacy raw coverage cannot become a clean scan after resume", t => {
  const source = createSession({ seed: 13502, startYear: 2026 });
  t.mock.method(GameSession.prototype, "simulateOneSeason", function () { this.seasonsSimulated += 1; });
  let checkpoint;
  source.runRealismVerification({ seasons: 2, maxSeasons: 1, onCheckpoint: value => { checkpoint = json(value); } });
  checkpoint.schemaVersion = "1.0";
  delete checkpoint.rawNumericCoverage;
  const legacySignature = JSON.parse(checkpoint.sourceSignature);
  delete legacySignature.sourceIntegrity.passes;
  checkpoint.sourceSignature = JSON.stringify(legacySignature);
  const report = source.runRealismVerification({ seasons: 2, checkpoint });
  assert.equal(report.numericIntegrity.status, "fail");
  assert.equal(report.numericIntegrity.simulated.status, "incomplete");
  assert.deepEqual(report.numericIntegrity.simulated.missingSeasons, [1]);
  assert.equal(report.numericIntegrity.simulated.coveredSeasons, 1);
});

test("a later clean raw season cannot erase an earlier failed checkpoint receipt", t => {
  const source = createSession({ seed: 13503, startYear: 2026 });
  t.mock.method(GameSession.prototype, "simulateOneSeason", function () {
    if (this.seasonsSimulated === 0) this.statBook.warehouse.rawProbe = -Infinity;
    else delete this.statBook.warehouse.rawProbe;
    this.seasonsSimulated += 1;
  });
  let checkpoint;
  source.runRealismVerification({ seasons: 2, maxSeasons: 1, onCheckpoint: value => { checkpoint = json(value); } });
  const report = source.runRealismVerification({ seasons: 2, checkpoint });
  assert.equal(report.numericIntegrity.simulated.status, "fail");
  assert.equal(report.numericIntegrity.simulated.coveredSeasons, 2);
  assert.deepEqual(report.numericIntegrity.simulated.missingSeasons, []);
  assert.ok(report.numericIntegrity.simulated.issues.some(issue => issue.season === 1 && issue.path === "statBook.warehouse.rawProbe"));
});
