import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { reconcileStagingAuthority, validateStagingAuthorityReceipt } from "../scripts/reconcile-staging-authority.mjs";

const revision = "a".repeat(40);
const receipt = {
  schemaVersion: "1.1",
  kind: "independent-staging-authority",
  sourceRevision: revision,
  artifactFingerprint: { algorithm: "sha256", digest: "b".repeat(64), fileCount: 42 },
  deploymentId: "deployment-1",
  stableUrl: "https://staging.playfranchisearchitect.com",
  domainStatus: "active",
  independent: true,
  exactRevision: true,
  exactArtifact: true,
  provenance: { status: "verified", checksPassed: 9, checksTotal: 9 },
  rollback: { previousDeploymentId: "deployment-0", available: true },
  verified: true,
  observedAt: "2026-08-03T12:00:00.000Z"
};

test("staging authority rejects receipts that collapse any independent proof", () => {
  assert.equal(validateStagingAuthorityReceipt(receipt, revision).valid, true);
  for (const mutation of [
    { verified: false },
    { independent: false },
    { domainStatus: "pending" },
    { exactRevision: false },
    { exactArtifact: false },
    { provenance: { status: "failed" } }
  ]) {
    assert.equal(validateStagingAuthorityReceipt({ ...receipt, ...mutation }, revision).valid, false);
  }
});

test("staging authority updates PROJECT_STATUS only from the exact verified receipt", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "franchise-staging-authority-"));
  fs.mkdirSync(path.join(root, "context"));
  fs.copyFileSync(new URL("../context/PROJECT_STATUS.schema.json", import.meta.url), path.join(root, "context", "PROJECT_STATUS.schema.json"));
  fs.writeFileSync(path.join(root, "context", "PROJECT_STATUS.json"), JSON.stringify({
    schemaVersion: "1.7",
    slug: "staging-authority-fixture",
    name: "Staging authority fixture",
    status: "FORGE",
    health: "healthy",
    lastUpdated: "2026-08-03",
    currentSession: 1,
    lastSession: 1,
    silLastSession: 1,
    currentFocus: "Verify staging authority",
    nextMilestone: "Verify receipt reconciliation",
    lastSessionSummary: "Prepared staging authority fixture",
    sessionState: {
      version: 1,
      durableSession: 1,
      currentFocus: "Verify staging authority",
      nextMilestone: "Verify receipt reconciliation",
      lastSessionSummary: "Prepared staging authority fixture"
    },
    silMax: 1000,
    silScore: 1000,
    silCategoriesV3: {
      devHealth: 100,
      creativeAlignment: 100,
      momentum: 100,
      engagement: 100,
      processQuality: 100,
      crossRepoCoherence: 100,
      securityPosture: 100,
      ecosystemIntegration: 100,
      capitalEfficiency: 100,
      automationCoverage: 100
    },
    testingSurfaces: [{ type: "staging", label: "Old", url: "https://old.invalid" }]
  }));
  const authority = reconcileStagingAuthority({ root, receipt, expectedRevision: revision });
  const status = JSON.parse(fs.readFileSync(path.join(root, "context", "PROJECT_STATUS.json"), "utf8"));
  assert.equal(status.stagingType, "cloudflare-pages");
  assert.equal(status.stagingUrl, receipt.stableUrl);
  assert.equal(status.stagingAuthority.receiptSha256, authority.receiptSha256);
  assert.deepEqual(status.testingSurfaces.filter((entry) => entry.type === "staging").map((entry) => entry.url), [receipt.stableUrl]);
  assert.doesNotThrow(() => reconcileStagingAuthority({ root, receipt, expectedRevision: revision, checkOnly: true }));
});

// S136: the per-file list was 59 KB of a 100 KB status file every session reads.
test("the checked-in record keeps the digest and drops the per-file list, and still verifies", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "franchise-staging-compact-"));
  fs.mkdirSync(path.join(root, "context"));
  fs.copyFileSync(new URL("../context/PROJECT_STATUS.schema.json", import.meta.url), path.join(root, "context", "PROJECT_STATUS.schema.json"));
  fs.copyFileSync(new URL("../context/PROJECT_STATUS.json", import.meta.url), path.join(root, "context", "PROJECT_STATUS.json"));
  const entries = Array.from({ length: 466 }, (_, index) => ({ path: `lib/module-${index}.js`, sha256: "c".repeat(64), bytes: 1000 + index }));
  const heavy = { ...receipt, artifactFingerprint: { algorithm: "sha256", digest: "d".repeat(64), files: entries.length, exclusions: ["_health"], entries } };
  reconcileStagingAuthority({ root, receipt: heavy, expectedRevision: revision });
  const stored = JSON.parse(fs.readFileSync(path.join(root, "context", "PROJECT_STATUS.json"), "utf8")).stagingAuthority;
  assert.deepEqual(stored.artifactFingerprint, { algorithm: "sha256", digest: "d".repeat(64), files: 466, exclusions: ["_health"] });
  assert.ok(JSON.stringify(stored).length < 2000, "the record is small again");
  assert.doesNotThrow(() => reconcileStagingAuthority({ root, receipt: heavy, expectedRevision: revision, checkOnly: true }), "the full receipt still verifies against the compact record");
});
