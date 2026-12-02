// Raw scan receipts survive JSON normalization and omitted snapshot warehouses.
// These are diagnostic evidence, not authentication of an untrusted save file.
const validCount = value => Number.isSafeInteger(value) && value >= 0;
function validScan(scan, roots) {
  if (!scan || !["pass", "fail", "incomplete"].includes(scan.status)
    || !validCount(scan.inspectedNodes) || scan.inspectedNodes === 0
    || !validCount(scan.inspectedNumbers) || scan.inspectedNumbers > scan.inspectedNodes
    || !Number.isSafeInteger(scan.passes) || scan.passes < 1
    || typeof scan.truncated !== "boolean" || !Array.isArray(scan.issues)
    || scan.issues.length > 12 || scan.issueCount !== scan.issues.length
    || JSON.stringify(scan.scannedRoots) !== JSON.stringify(roots)) return false;
  if (Array.from(scan.issues).some(issue => !issue || typeof issue.path !== "string" || !issue.path
    || !["NaN", "Infinity"].includes(issue.kind))) return false;
  return scan.status === (scan.issueCount ? "fail" : scan.truncated ? "incomplete" : "pass");
}

export function restoreNumericCoverage(checkpoint, roots) {
  if (!checkpoint) return [];
  // Legacy checkpoints remain playable diagnostics, but cannot borrow evidence
  // from their JSON-normalized snapshot for the already-completed raw seasons.
  if (checkpoint.schemaVersion === "1.0") return Array(checkpoint.completedSeasons).fill(null);
  const coverage = checkpoint.rawNumericCoverage;
  if (!coverage || coverage.schemaVersion !== "1.0" || !Array.isArray(coverage.seasons)
    || coverage.seasons.length !== checkpoint.completedSeasons
    || Array.from(coverage.seasons).some((entry, index) => !entry || entry.season !== index + 1
      || (entry.scan !== null && !validScan(entry.scan, roots)))) {
    throw new Error("Realism checkpoint raw numeric coverage does not match its completed seasons.");
  }
  return coverage.seasons.map(entry => entry.scan === null ? null : structuredClone(entry.scan));
}

export function numericCoverageCheckpoint(scans) {
  return { schemaVersion: "1.0", seasons: scans.map((scan, index) => ({ season: index + 1, scan: scan === null ? null : structuredClone(scan) })) };
}

export function summarizeNumericCoverage(scans, roots) {
  scans = Array.from(scans);
  const present = scans.filter(Boolean);
  const missingSeasons = scans.flatMap((scan, index) => scan ? [] : [index + 1]);
  const issues = scans.flatMap((scan, index) => (scan?.issues || []).map(issue => ({ ...issue, season: index + 1 })));
  const truncated = missingSeasons.length > 0 || present.some(scan => scan.truncated);
  return {
    status: issues.length ? "fail" : truncated ? "incomplete" : "pass",
    scannedRoots: [...roots],
    inspectedNodes: present.reduce((sum, scan) => sum + scan.inspectedNodes, 0),
    inspectedNumbers: present.reduce((sum, scan) => sum + scan.inspectedNumbers, 0),
    truncated, issueCount: issues.length, issues,
    passes: present.reduce((sum, scan) => sum + scan.passes, 0),
    coveredSeasons: present.length, totalSeasons: scans.length, missingSeasons,
    boundary: "Each covered season was scanned in raw memory before checkpoint serialization; historical missing coverage remains incomplete."
  };
}
