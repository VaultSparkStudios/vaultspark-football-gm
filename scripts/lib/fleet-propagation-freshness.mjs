// fleet-propagation-freshness.mjs — ITEM 1B. Single source of truth for the one
// question the fleet-propagation-freshness doctor probe and the auto-drain
// workflow both need: "how many fleet repos are carrying canon/agent metadata
// the queue knows is stale, and is the auto-drain path itself alive?"
//
// HONESTY DISCIPLINE (CANON-031). This lib derives EVERY number from a real,
// readable source and is explicit about what it CANNOT know:
//
//   • PENDING_PROPAGATION.json → queue[].queuedAt is the authoritative
//     stale-metadata signal: a repo with a queued canon/agent change older than
//     `staleHours` has provably-unapplied metadata (the change was authored,
//     lock-skipped, and never drained). This is a true positive — not a guess.
//
//   • The queue can only speak about repos that ARE queued. A repo with NO
//     queue entry is `unknown-by-queue`, NOT proven-fresh: maybe it adopted the
//     change, maybe it was never targeted. We never count an absent entry as
//     fresh and we say so (`queueCanProve`). Inventing a fresh count for the
//     whole fleet from queue-silence would be the exact never-emitted-value lie
//     this probe exists to prevent.
//
//   • PROPAGATOR_HEARTBEAT.json → at is the auto-drain liveness signal. If the
//     auto-drain heartbeat is stale, the deferred-propagation pull path is the
//     ROOT CAUSE of any stale-metadata accumulation — surfaced distinctly so the
//     founder fixes the drainer, not the symptom.
//
// Verdict is severity 'warn' (never blocking): stale fleet metadata is a
// sibling-rollout / dormancy signal (each repo's own /start or the scheduled
// auto-drain clears it), not studio-ops's own state being broken. studio-ops
// cannot canon-safely force-apply a sibling tree (no-sibling-tree-edits), so it
// must not RED its own board for a condition it cannot itself remediate.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..', '..');

const HOUR_MS = 3_600_000;
export const DEFAULT_STALE_HOURS = 48;          // a queued canon/agent change older than this is stale fleet metadata
// The auto-drain workflow runs on an ~8h cadence (.github/workflows/auto-drain-propagation.yml).
// Allow ~2 missed cycles before calling the drain path itself dead.
export const DEFAULT_DRAIN_HEARTBEAT_HOURS = 18;

function readJson(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
}

// Pure core — fully injectable so the test never touches the real filesystem.
// Inputs:
//   queue       : PENDING_PROPAGATION.json.queue[]  (entries with slug, changesPending, queuedAt)
//   heartbeat   : PROPAGATOR_HEARTBEAT.json | null   (auto-drain liveness; { at, interval_sec })
//   now         : ms epoch
//   staleHours  : queued-entry staleness threshold
//   drainHeartbeatHours : how stale the auto-drain heartbeat may be before it is "dead"
//
// Returns a structured, honest report. `verdict` is one of green|warn.
/**
 * S389 — a queue entry the recipient's drain left for retry (a held hook verdict). Held only
 * while EVERY pending change is one the retry covers: other writers append changes to an
 * existing entry without clearing `retry` (review S389 #2), and such a change is undrained.
 */
/**
 * S390 review r2 #1 — the time an entry has waited for a drain. queueChange refreshes queuedAt
 * on every merge (a settle needs it to see a mid-drain append), so a producer re-run would
 * make a recipient that never drains look fresh forever; firstQueuedAt is the oldest undrained
 * request and a merge never moves it. Legacy entries fall back to queuedAt.
 */
export function queuedSince(entry) {
  return entry?.firstQueuedAt ?? entry?.queuedAt ?? null;
}

export function isHeldRetry(entry) {
  const effects = entry?.retry?.effects;
  if (!effects || typeof effects !== 'object') return false;
  const pending = Array.isArray(entry.changesPending) ? entry.changesPending : [];
  return pending.length > 0 && pending.every((c) => Object.prototype.hasOwnProperty.call(effects, c));
}

export function computeFleetFreshness({
  queue = [],
  heartbeat = null,
  now = Date.now(),
  staleHours = DEFAULT_STALE_HOURS,
  drainHeartbeatHours = DEFAULT_DRAIN_HEARTBEAT_HOURS,
} = {}) {
  const staleMs = staleHours * HOUR_MS;

  // Per-entry age (only entries that carry a parseable queuedAt can be aged;
  // an undated entry is surfaced separately — never silently treated as fresh).
  const dated = [];
  const undated = [];
  const heldForRetry = [];
  for (const e of Array.isArray(queue) ? queue : []) {
    if (!e || !e.slug) continue;
    // S389 — drained by the recipient and held (core.hooksPath, held source): not stale
    // metadata awaiting a drain. Reported apart; graded by check-hook-adoption.
    if (isHeldRetry(e)) { heldForRetry.push(e.slug); continue; }
    const t = queuedSince(e) ? Date.parse(queuedSince(e)) : NaN;
    if (Number.isNaN(t)) { undated.push(e.slug); continue; }
    dated.push({ slug: e.slug, ageHours: (now - t) / HOUR_MS, changes: e.changesPending || [] });
  }

  const staleEntries = dated.filter(d => d.ageHours * HOUR_MS > staleMs).sort((a, b) => b.ageHours - a.ageHours);
  const staleRepos = [...new Set(staleEntries.map(e => e.slug))];
  const freshlyQueued = dated.filter(d => d.ageHours * HOUR_MS <= staleMs).length;
  const queuedRepos = [...new Set(dated.map(d => d.slug).concat(undated))];

  // Auto-drain heartbeat liveness — the root-cause signal.
  let drain = { state: 'unknown', detail: 'no PROPAGATOR_HEARTBEAT.json — auto-drain liveness unknown' };
  if (heartbeat && heartbeat.at) {
    const ageHours = (now - Date.parse(heartbeat.at)) / HOUR_MS;
    if (Number.isNaN(ageHours)) {
      drain = { state: 'malformed', detail: 'heartbeat.at unparseable' };
    } else if (ageHours > drainHeartbeatHours) {
      drain = { state: 'stale', ageHours, detail: `auto-drain heartbeat ${Math.round(ageHours)}h old (>${drainHeartbeatHours}h) — drain path may be down` };
    } else {
      drain = { state: 'fresh', ageHours, detail: `auto-drain heartbeat ${Math.round(ageHours)}h old` };
    }
  }

  const oldestStaleHours = staleEntries.length ? Math.round(staleEntries[0].ageHours) : 0;

  // Verdict: warn (never blocking) if any repo carries stale metadata OR the
  // auto-drain heartbeat is stale/malformed (the pull path that would clear it
  // is itself broken). Green otherwise.
  const drainUnhealthy = drain.state === 'stale' || drain.state === 'malformed';
  const verdict = (staleRepos.length > 0 || undated.length > 0 || drainUnhealthy) ? 'warn' : 'green';

  const reasons = [];
  if (staleRepos.length) reasons.push(`${staleRepos.length} repo(s) with canon/agent metadata stale >${staleHours}h: ${staleEntries.map(e => `${e.slug} ${Math.round(e.ageHours)}h`).join(', ')}`);
  if (undated.length) reasons.push(`${undated.length} queue entry(s) undated (cannot age — treated as unknown, never fresh): ${undated.join(', ')}`);
  if (drainUnhealthy) reasons.push(drain.detail);
  if (heldForRetry.length) reasons.push(`${heldForRetry.length} drained-but-held for retry (check-hook-adoption): ${heldForRetry.join(', ')}`);
  if (verdict === 'green') reasons.push(`no stale fleet metadata · ${freshlyQueued} fresh in queue · ${drain.state === 'fresh' ? 'auto-drain alive' : drain.detail}`);

  return {
    verdict,
    staleHours,
    drainHeartbeatHours,
    // The honest headline number: repos the QUEUE can prove carry stale metadata.
    staleRepoCount: staleRepos.length,
    staleRepos,
    staleEntries,
    oldestStaleHours,
    freshlyQueued,
    undatedRepos: undated,
    queuedRepoCount: queuedRepos.length,
    heldForRetry,
    // Explicit honesty: the queue can only speak about queued repos. It does NOT
    // know the freshness of repos that were never queued — never claim it does.
    queueCanProve: 'staleness for queued repos only; absence of a queue entry is NOT proof of freshness',
    drain,
    reasons,
  };
}

// Filesystem wrapper — reads the real sources under ROOT.
export function loadFleetFreshness({ root = ROOT, now = Date.now(), staleHours = DEFAULT_STALE_HOURS, drainHeartbeatHours = DEFAULT_DRAIN_HEARTBEAT_HOURS } = {}) {
  const pp = readJson(path.join(root, 'portfolio', 'PENDING_PROPAGATION.json'), { queue: [] });
  const heartbeat = readJson(path.join(root, 'portfolio', 'ark', 'PROPAGATOR_HEARTBEAT.json'), null);
  return computeFleetFreshness({
    queue: Array.isArray(pp.queue) ? pp.queue : [],
    heartbeat,
    now,
    staleHours,
    drainHeartbeatHours,
  });
}

export default { computeFleetFreshness, loadFleetFreshness, DEFAULT_STALE_HOURS, DEFAULT_DRAIN_HEARTBEAT_HOURS, ROOT };
