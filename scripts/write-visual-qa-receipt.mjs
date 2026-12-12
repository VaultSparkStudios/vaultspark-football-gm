#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { writeCaptureLedger } from "./visual-qa-retention.mjs";

const root = process.cwd();
const outputRoot = path.join(root, "output", "playwright");
const receiptDir = path.join(root, "docs", "visual-qa");
const surfaceLabels = new Map([
  ["game-overview", "Franchise Desk, first-season contract, and Front Office Advisor"],
  ["game-league", "League standings and season navigation"],
  ["game-league-log", "League transaction log and filters"],
  ["game-gm-profile", "General Manager career and save controls"],
  ["game-roster", "Team workspace roster mode"],
  ["game-depth", "Team workspace depth mode"],
  ["game-trades", "Trade market and club identity"],
  ["game-dialog", "First-run Opening Contract tutorial"],
  ["tutorial-skip", "Opening Contract above the mobile deck; ordinary Skip action"],
  ["tutorial-identity", "Opening Contract identity choice under production policy"],
  ["tutorial-pressure", "Opening Contract pressure choice under production policy"],
  ["tutorial-first-call", "Opening Contract first call under production policy"],
  ["tutorial-receipt", "Committed Opening Contract receipt under production policy"],
  ["advisor", "Styled Front Office Advisor under production policy"],
  ["dynasty-timeline", "Theme-aware dynasty history fixture under production policy"],
  ["first-debrief", "Optional first-debrief feedback under production policy"],
  ["moment-card", "Moment share control under production policy"],
  ["return-digest", "Return-session digest under production policy"],
  ["cap-pressure", "Opening salary-cap pressure and General Manager legacy"],
  ["waiver-identity", "Named and rated waiver-wire player identity"],
  ["franchise-legends", "Franchise Legends dynasty memory"],
  ["gm-persona", "General Manager market reputation"],
  ["trophy-road", "Trophy Road progress and next unlock"],
  ["sim-watch-reel", "Broadcast Director Final Reel"],
  ["room-watch", "Position Room Watch parity alerts"],
  ["architect-cut", "Architect's Cut and Decision Anthology"],
  ["guide-modal", "Game Guide populated modal"],
  ["rival-coaching", "Rival coaching ownership boundary"],
  ["decision-archive", "Permanent Decision Archive sparse state"],
  ["co-gm-brief", "Privacy-bounded Co-GM Brief"],
  ["prediction-receipt", "Prediction winner and margin receipt"],
  ["agent-negotiation", "Canonical contract-year agent negotiation"],
  ["draft-trade-review", "Irreversible live-pick trade confirmation"],
  ["hof-ceremony", "Hall of Fame induction ceremony"],
  ["architect-signature", "Architecture Review strongest mastery signature"],
  ["architect-objective", "Player-authored Architect Objective hierarchy"],
  ["exact-command-center", "Ranked General Manager command strip"],
  ["exact-command-target", "Exact command destination and keyboard focus target"],
  ["facility-capital", "Owner facility-capital liquidity, runway, and obligation receipt"],
  ["gist-authentication", "Cloud-save corruption and optional authentication boundary"]
]);

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log("Usage: node scripts/write-visual-qa-receipt.mjs");
  process.exit(0);
}

const candidates = (await fs.readdir(outputRoot, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory() && entry.name.startsWith("responsive-") && !entry.name.includes("-lazy-style"))
  .map((entry) => path.join(outputRoot, entry.name));
if (!candidates.length) throw new Error("No responsive evidence directory found");

const evidenceDirs = (await Promise.all(candidates.map(async (dir) => {
  try {
    return { dir, stat: await fs.stat(path.join(dir, "responsive-evidence.json")) };
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}))).filter(Boolean);
if (!evidenceDirs.length) throw new Error("No completed responsive evidence report found");
evidenceDirs.sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
const evidenceDir = evidenceDirs[0].dir;
const reportBuffer = await fs.readFile(path.join(evidenceDir, "responsive-evidence.json"));
const report = JSON.parse(reportBuffer);
if (report.status !== "passed") throw new Error("Latest responsive evidence did not pass");
if (report.kind === "provisional-rendered-evidence" || report.coverage?.scope !== "full") {
  throw new Error("Canonical visual receipt requires a full immutable artifact proof, not an iteration capture.");
}
if (!/^[a-f0-9]{40}$/i.test(report.sourceRevision || "")) throw new Error("Responsive evidence is not bound to an immutable source revision");
if (!/^[a-f0-9]{64}$/i.test(report.artifactFingerprint?.digest || "")) throw new Error("Responsive evidence is not bound to an immutable artifact fingerprint");
const realEvidenceDir = await fs.realpath(evidenceDir);
async function readResponsiveCapture(sourceName) {
  const records = (report.captures || []).filter((item) => item.name === sourceName.replace(/\.png$/, ""));
  if (records.length !== 1) throw new Error(`Expected one responsive capture record: ${sourceName}`);
  const record = records[0];
  const relative = String(record.file || "").replace(/\\/g, "/");
  if (!relative || path.isAbsolute(relative) || /^[a-z]:/i.test(relative)
    || relative.split("/").includes("..") || path.basename(relative) !== sourceName) {
    throw new Error(`Unsafe responsive capture path: ${sourceName}`);
  }
  const source = await fs.realpath(path.resolve(evidenceDir, relative));
  if (!source.startsWith(`${realEvidenceDir}${path.sep}`)) throw new Error(`Responsive capture escaped evidence directory: ${sourceName}`);
  const buffer = await fs.readFile(source);
  if (record.bytes !== buffer.length || !/^[a-f0-9]{64}$/i.test(record.sha256 || "") || sha256(buffer) !== record.sha256) {
    throw new Error(`Responsive capture hash or size mismatch: ${sourceName}`);
  }
  return buffer;
}
const projectStatus = JSON.parse(await fs.readFile(path.join(root, "context", "PROJECT_STATUS.json"), "utf8"));
const explicitReceiptSession = Number(process.env.RECEIPT_SESSION || 0);
const receiptSession = Number.isInteger(explicitReceiptSession) && explicitReceiptSession > 0
  ? explicitReceiptSession
  : Math.max(1, Number(projectStatus.currentSession || 0) + 1);

await fs.mkdir(receiptDir, { recursive: true });
const captures = [];
for (const viewport of ["desktop", "mobile"]) {
  for (const [surface, page] of surfaceLabels) {
    for (const theme of ["dark", "light"]) {
      const sourceName = `${viewport}-${surface}-${theme}.png`;
      const targetName = `s${receiptSession}-${sourceName}`;
      const buffer = await readResponsiveCapture(sourceName);
      await fs.writeFile(path.join(receiptDir, targetName), buffer);
      captures.push({
        file: targetName,
        sha256: sha256(buffer),
        theme,
        viewport: viewport === "desktop" ? { width: 1440, height: 1000 } : { width: 390, height: 844 },
        page
      });
    }
  }
}
for (const viewport of ["tablet", "mobile"]) {
  for (const theme of ["dark", "light"]) {
    const sourceName = `${viewport}-nav-drawer-${theme}.png`;
    const targetName = `s${receiptSession}-${sourceName}`;
    const buffer = await readResponsiveCapture(sourceName);
    await fs.writeFile(path.join(receiptDir, targetName), buffer);
    captures.push({
      file: targetName,
      sha256: sha256(buffer),
      theme,
      viewport: viewport === "tablet" ? { width: 768, height: 1024 } : { width: 390, height: 844 },
      page: "Notch-safe off-canvas section navigation"
    });
  }
}
for (const theme of ["dark", "light"]) {
  const sourceName = `mobile-game-loop-${theme}.png`;
  const targetName = `s${receiptSession}-${sourceName}`;
  const buffer = await readResponsiveCapture(sourceName);
  await fs.writeFile(path.join(receiptDir, targetName), buffer);
  captures.push({
    file: targetName,
    sha256: sha256(buffer),
    theme,
    viewport: { width: 390, height: 844 },
    page: "Mobile weekly decision deck and sticky command dock"
  });
}

const publicEvidenceDir = path.join(outputRoot, "public-qa");
const publicReport = JSON.parse(await fs.readFile(path.join(publicEvidenceDir, "report.json"), "utf8"));
if (publicReport.status !== "passed" || publicReport.failures?.length) {
  throw new Error("Public-page evidence did not pass its delivered-policy checks");
}
if (publicReport.sourceRevision !== report.sourceRevision
  || publicReport.artifactFingerprint?.digest !== report.artifactFingerprint.digest) {
  throw new Error("Public-page captures do not match the responsive candidate and artifact");
}
for (const item of publicReport.captures || []) {
  if (item.status !== 200 || item.documentWidth > item.width + 1 || !item.policyMatchesArtifact || item.policyViolations?.length) {
    throw new Error(`Public-page capture failed: ${item.file}`);
  }
  const targetName = `s${receiptSession}-public-${item.file}`;
  const buffer = await fs.readFile(path.join(publicEvidenceDir, item.file));
  await fs.writeFile(path.join(receiptDir, targetName), buffer);
  captures.push({
    file: targetName,
    sha256: sha256(buffer),
    theme: item.theme,
    viewport: { width: item.viewport.width, height: item.viewport.height },
    page: `Public ${item.route}`
  });
}

const receipt = {
  schemaVersion: 1,
  capturedAt: new Date(Math.max(Date.parse(report.generatedAt), Date.parse(publicReport.capturedAt))).toISOString(),
  sourceRevision: report.sourceRevision,
  artifactFingerprint: report.artifactFingerprint,
  artifact: `${report.artifact || path.relative(root, evidenceDir).replace(/\\/g, "/")} responsive-evidence:${sha256(reportBuffer)}`,
  themes: ["dark", "light"],
  captures,
  inspection: {
    renderedPixelsReviewed: false,
    reviewer: "session-agent",
    findings: [],
    fixesApplied: [],
    blockingDefectsOpen: null
  }
};

await fs.writeFile(path.join(receiptDir, "LATEST.json"), `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
const ledger = writeCaptureLedger({ root });
console.log(`Capture ledger updated: ${ledger.added} new, ${ledger.revised} revised hashes`);
console.log(`Visual QA receipt written: ${captures.length} captures from ${path.basename(evidenceDir)}`);
