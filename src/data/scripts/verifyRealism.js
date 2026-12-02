import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync, gunzipSync } from "node:zlib";
import { createSession, createSessionFromSnapshot } from "../../runtime/bootstrap.js";

export const INCOMPLETE_EXIT_CODE = 75;
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export function parseArgs(argv) {
  const args = { seasons: 12, seed: 2026, startYear: new Date().getFullYear(),
    realismProfilePath: null, careerRealismProfilePath: null,
    outFile: "output/realism-verification.json", checkpoint: null,
    progress: "output/realism-progress.json", maxSeasons: null, resume: false, sourceRevision: null };
  const options = { "--seasons": "seasons", "--seed": "seed", "--startYear": "startYear",
    "--realismProfilePath": "realismProfilePath", "--careerRealismProfilePath": "careerRealismProfilePath",
    "--outFile": "outFile", "--checkpoint": "checkpoint", "--progress": "progress",
    "--max-seasons-per-run": "maxSeasons", "--source-revision": "sourceRevision" };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--resume") { args.resume = true; continue; }
    const key = options[argv[i]];
    if (!key || !argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error(`Unknown or incomplete argument: ${argv[i]}`);
    args[key] = argv[++i];
  }
  for (const [key, min, max] of [["seasons", 1, 30], ["seed", 0, 0xffffffff], ["startYear", 1900, 2200], ["maxSeasons", 1, 30]]) {
    if (args[key] == null) continue;
    args[key] = Number(args[key]);
    if (!Number.isInteger(args[key]) || args[key] < min || args[key] > max) throw new Error(`${key} must be an integer from ${min} to ${max}.`);
  }
  if (args.sourceRevision != null && !/^[a-f0-9]{40}$/i.test(args.sourceRevision)) throw new Error("source-revision must be a full commit SHA.");
  if ((args.resume || args.maxSeasons != null) && !args.checkpoint) throw new Error("Segmented verification and --resume require --checkpoint.");
  const outputs = [args.outFile, args.progress, args.checkpoint].filter(Boolean).map(p => path.resolve(p));
  if (new Set(outputs).size !== outputs.length) throw new Error("Report, progress and checkpoint paths must differ.");
  return args;
}

/** Content identity, not mtime or a user-supplied commit label. Includes the full
 * engine, shared browser contracts and profile inputs plus the dependency lock. Checkpoints from other code
 * are deliberately refused even if their seed and requested season count match. */
export function sourceFingerprint(root = ROOT) {
  const hash = createHash("sha256");
  const visit = relative => {
    for (const name of fs.readdirSync(path.join(root, relative)).sort()) {
      const rel = path.join(relative, name), file = path.join(root, rel);
      if (fs.lstatSync(file).isSymbolicLink()) throw new Error("Symlinked simulation source cannot bind a checkpoint.");
      if (fs.statSync(file).isDirectory()) visit(rel);
      else if (/\.(?:js|json)$/.test(name)) hash.update(rel.replaceAll("\\", "/")).update("\0").update(fs.readFileSync(file)).update("\0");
    }
  };
  visit("src");
  // The engine imports browser-safe contracts from public/lib (body geometry,
  // tactics, challenge codes and more). Bind that source surface as well; hashing
  // src alone would allow changed simulation inputs across checkpoint segments.
  visit("public");
  for (const rel of ["package.json", "package-lock.json"]) hash.update(rel).update("\0").update(fs.readFileSync(path.join(root, rel))).update("\0");
  return hash.digest("hex");
}

export function writeAtomic(file, value, { compressed = false } = {}) {
  const target = path.resolve(file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporary = `${target}.${process.pid}.tmp`;
  try {
    const bytes = Buffer.from(`${JSON.stringify(value)}\n`);
    fs.writeFileSync(temporary, compressed ? gzipSync(bytes, { level: 1 }) : bytes);
    fs.renameSync(temporary, target);
  } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
}

export function readCheckpoint(file, { fingerprint, configuration, sourceRevision }) {
  let envelope;
  try { envelope = JSON.parse(gunzipSync(fs.readFileSync(file), { maxOutputLength: 512 * 1024 * 1024 }).toString("utf8")); }
  catch { throw new Error("Realism checkpoint is unreadable or corrupt; no simulation resumed."); }
  const body = envelope?.body;
  if (!body || envelope.sha256 !== digest(body) || body.schemaVersion !== "1.0"
    || body.kind !== "source-bound-realism-checkpoint" || body.sourceFingerprint !== fingerprint
    || body.sourceRevision !== sourceRevision || JSON.stringify(body.configuration) !== JSON.stringify(configuration)
    || !body.sourceSnapshot || !body.simulation) {
    throw new Error("Realism checkpoint integrity, source, profiles or configuration does not match; no simulation resumed.");
  }
  return body;
}

export function main(argv = process.argv.slice(2), { create = createSession, restore = createSessionFromSnapshot,
  fingerprint = sourceFingerprint, log = console.log, now = () => new Date().toISOString() } = {}) {
  if (argv.includes("--help") || argv.includes("-h")) {
    log("Usage: node src/data/scripts/verifyRealism.js [--seasons 24] [--seed 2026] [--startYear 2026] [--checkpoint output/realism-checkpoint.json.gz] [--resume] [--max-seasons-per-run 4] [--progress output/realism-progress.json] [--outFile output/realism-verification.json] [--source-revision SHA]");
    return 0;
  }
  const args = parseArgs(argv);
  const configuration = { seasons: args.seasons, seed: args.seed, startYear: args.startYear,
    seasonProfile: args.realismProfilePath ? digest(fs.readFileSync(args.realismProfilePath, "utf8")) : "default",
    careerProfile: args.careerRealismProfilePath ? digest(fs.readFileSync(args.careerRealismProfilePath, "utf8")) : "default" };
  const identity = { fingerprint: fingerprint(), configuration, sourceRevision: args.sourceRevision };
  const previous = args.resume ? readCheckpoint(args.checkpoint, identity) : null;
  const session = previous ? restore(previous.sourceSnapshot) : create({
    seed: args.seed, startYear: args.startYear,
    realismProfilePath: args.realismProfilePath, careerRealismProfilePath: args.careerRealismProfilePath
  });
  // Keep this original baseline for every segment. Never use the last simulated
  // year as the starting population of a shorter progression/career report.
  const sourceSnapshot = previous?.sourceSnapshot || JSON.parse(JSON.stringify(session.toSnapshot()));
  let completedSeasons = previous?.simulation.completedSeasons || 0;
  const progress = status => ({ schemaVersion: "1.0", kind: "continuous-realism-progress", status,
    authoritative: false, completedSeasons, totalSeasons: args.seasons,
    sourceFingerprint: identity.fingerprint, sourceRevision: args.sourceRevision, configuration, observedAt: now(),
    boundary: "Progress and checkpoint transfer are not a completed realism report or proof of calibration." });
  if (fs.existsSync(args.outFile)) fs.unlinkSync(args.outFile);
  writeAtomic(args.progress, progress("running"));
  log(`Continuous realism sample: ${completedSeasons}/${args.seasons} seasons; resuming=${Boolean(previous)}.`);
  try {
    const report = session.runRealismVerification({ seasons: args.seasons, checkpoint: previous?.simulation || null,
      maxSeasons: args.maxSeasons, onCheckpoint: simulation => {
        completedSeasons = simulation.completedSeasons;
        if (args.checkpoint) {
          const body = { schemaVersion: "1.0", kind: "source-bound-realism-checkpoint",
            sourceFingerprint: identity.fingerprint, sourceRevision: args.sourceRevision, configuration,
            sourceSnapshot, simulation };
          writeAtomic(args.checkpoint, { body, sha256: digest(body) }, { compressed: true });
        }
        writeAtomic(args.progress, progress("running"));
        log(`Season checkpoint: ${completedSeasons}/${args.seasons} complete; next year ${simulation.snapshot.currentYear}.`);
      } });
    if (report.status === "incomplete") {
      writeAtomic(args.progress, progress("incomplete"));
      log(`INCOMPLETE: retained ${completedSeasons}/${args.seasons} continuous seasons; no final report written.`);
      return INCOMPLETE_EXIT_CODE;
    }
    completedSeasons = args.seasons;
    report.execution = { ...progress("complete"), kind: "continuous-realism-completion", authoritative: true, continuousCareer: true };
    writeAtomic(args.outFile, report);
    writeAtomic(args.progress, progress("complete"));
    log(`Realism verification complete: ${completedSeasons}/${args.seasons} continuous seasons.`);
    log(`Season => on-target ${report.statusSummary?.season?.onTarget || 0}, watch ${report.statusSummary?.season?.watch || 0}, out ${report.statusSummary?.season?.outOfRange || 0}`);
    log(`Career => on-target ${report.statusSummary?.career?.onTarget || 0}, watch ${report.statusSummary?.career?.watch || 0}, out ${report.statusSummary?.career?.outOfRange || 0}`);
    return 0;
  } catch (error) {
    writeAtomic(args.progress, progress("failed"));
    throw error;
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try { process.exitCode = main(); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
