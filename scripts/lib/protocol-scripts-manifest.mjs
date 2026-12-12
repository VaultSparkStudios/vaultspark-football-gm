/**
 * protocol-scripts-manifest.mjs — S153 shared protocol-script propagation policy.
 *
 * Single source of truth for WHICH scripts propagate to every sibling repo and
 * HOW they are copied. Consumed by:
 *   - scripts/propagate-protocol-scripts.mjs   (push: studio-ops → siblings)
 *   - scripts/apply-pending-propagation.mjs    (pull: locked repo drains at /start)
 *
 * Extracted so the push and pull paths cannot drift (S153 pattern: paired
 * surfaces shipped in different sessions diverge — see CDR-S119.5).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { acquirePendingQueueLock } from './pending-queue-lock.mjs';
import { planGuardedCopy, primeCanonicalBlobHistory, CONFLICT_VERDICTS } from './propagation-ownership.mjs';
import { localImportSpecifiers } from './import-scan.mjs';

export const PROTOCOL_SCRIPTS = [
  // S426: the pre-push source and mandatory committed-secret gate travel together.
  // Install remains recipient-owned; the protocol drain does not activate pre-push.
  'scripts/git-hooks/pre-push',
  'scripts/check-push-committed-secrets.mjs',
  'scripts/check-agent-surface-integrity.mjs',
  'scripts/check-supply-chain-baseline.mjs',
  'scripts/install-hooks.mjs',
  // S445 (vaultspark-discovery r3): pre-push rule 4 runs this checker, so a new
  // project's first push failed when it had not been shipped. It travels with the hook.
  'scripts/check-model-router-adherence.mjs',
  'scripts/lib/shared-policies.mjs',
  // Scope references travel with their runtime consumer and compact AGENTS entrypoint.
  'docs/EXECUTION_CONTRACT.md',
  'docs/AGENT_ACTION_REFERENCE.md',
  'docs/STAGE_DIRECTED_WORK.md',
  'docs/RELEASE_PROMOTION_PROTOCOL.md',
  'scripts/check-release-candidate.mjs',
  'scripts/test/tier2-release-candidate.mjs',
  'scripts/check-audit-premises.mjs',
  // S397 — candidate admission named by audit/implement must travel with its import closure.
  'scripts/check-audit-plan-preflight.mjs',
  'scripts/test/tier2-audit-plan-preflight.mjs',
  // S385 — SESSION_PROTOCOL §2C 2.5 names the timing check; a recipient told to run it must
  // have it. Its lib (premise-gate-timing.mjs) travels through the import closure.
  'scripts/check-premise-gate-timing.mjs',
  // S388 [SIL][S387 #1] — the hook that stamps the Studio-Session trailer the timing check
  // binds on, and the lib it runs. The hook is SOURCE here; installing it into the hooks
  // dir git runs is the recipient-applied session-trailer-hook change type.
  'scripts/git-hooks/prepare-commit-msg',
  // S389 — its commit-msg companion stamps editor commits (marker handoff).
  'scripts/git-hooks/commit-msg',
  'scripts/lib/session-trailer.mjs',
  // Media profiles and their acceptance adapter travel with their consumers.
  'scripts/arc-profile.mjs',
  'scripts/arc-goal-binding.mjs',
  'scripts/lib/sprint-runner.mjs',
  'scripts/lib/skill-profile.mjs',
  'scripts/lib/project-profile.mjs',
  'scripts/lib/lifecycle-skill-profile.mjs',
  'scripts/lib/medium-quality-gates.mjs',
  // S273 [SIL S272 #1] — every repo can lose a session the same way studio-ops
  // lost S270 and S271: work committed and pushed, clean tree, every surface
  // agreeing with every other surface and all of them equally stale, because
  // closeout never ran. Surface-vs-surface probes cannot see that; this one
  // compares the record against git. Its only dependency, safe-spawn, already
  // propagates below.
  'scripts/check-writeback-currency.mjs',
  // S281 [SIL S280 #2] — the same drift class, one layer up: every repo runs
  // machine-global skill copies against its own propagated SESSION_PROTOCOL, and
  // a copy can silently lose a gate the protocol mandates. S280 measured exactly
  // that here (all three copies of /start had lost two unconditional gates), and
  // no sibling could detect it because the checker existed only in studio-ops.
  // The checker re-roots off its own location and skips the tracked-snapshot
  // role outside the control plane, so a sibling sees 2 roles rather than a
  // false missing-copy red.
  'scripts/check-protocol-skill-parity.mjs',
  'scripts/context-meter.mjs',
  // S198 — single source of truth for the context-meter verdict vocabulary + exit codes,
  // imported by context-meter.mjs (above) AND its tier1 contract test. Must propagate
  // alongside context-meter so every repo's meter resolves its verdict↔exit map.
  'scripts/lib/context-verdicts.mjs',
  // S262 — session-floor CONSUMES the meter reading, so it must propagate
  // alongside it. It did not, and that omission caused a real cross-repo
  // regression: the fixed meter began emitting pctUsed null while sibling copies
  // of session-floor still coerced a null to 0, turning cannot-measure into
  // a reported 0% used — a permanent CONTINUE from the gate meant to stop an overrun.
  // Five repos (Canon, Concurrent, Hashmark, Syntha, VOID) shipped in that state.
  //
  // Rule: propagating a PRODUCER without its CONSUMERS makes stale consumer
  // assumptions newly wrong. Anything reading a propagated contract belongs here.
  // (No quotes or apostrophes in this comment: tier2-protocol-paths-sync takes the
  // first quoted string on each line as an entry, so quoted prose becomes a phantom.)
  'scripts/session-floor.mjs',
  'scripts/lib/session-economics.mjs',
  'scripts/write-session-lock.mjs',
  // S258 — remotely visible, expiring session leases are the admission-control
  // source for scheduled writers. The checker also carries the fleet's
  // fail-closed no-scheduled-Git contract into each repo.
  'scripts/session-beacon.mjs',
  'scripts/check-scheduled-write-admission.mjs',
  'scripts/lib/session-beacon.mjs',
  'scripts/detect-session-mode.mjs',
  'scripts/compact-handoff.mjs',
  'scripts/check-secrets.mjs',
  'scripts/render-startup-brief.mjs',
  'scripts/validate-brief-format.mjs',
  'scripts/validate-skill-yaml.mjs',
  // S63e Step 3d enforcement surface — elevated-access blocker rule.
  'scripts/blocker-preflight.mjs',
  // S63e — routing intelligence v4
  'scripts/classify-session-intent.mjs',
  'scripts/verify-plan-mode.mjs',
  'scripts/mark-plan-mode.mjs',
  // S63e — capability intake + probes
  'scripts/paste-credential.mjs',
  'scripts/probe-capability.mjs',
  'scripts/lib/model-router.mjs',
  'scripts/lib/secrets.mjs',
  'scripts/lib/env-local.mjs',
  // S63 #267 — TASK_BOARD ID integrity (Step 3d closeout blocker)
  'scripts/validate-task-ids.mjs',
  // S65 #154 — closeout status board (canonical 7-block format)
  'scripts/render-closeout-board.mjs',
  'scripts/validate-closeout-board-format.mjs',
  'scripts/lib/brief-blocks.mjs',
  // S154 audit #10 — write-time SIL invariant (silScore := sum(silCategoriesV3),
  // categories clamped 0..100). Every repo's closeout writes status through this.
  'scripts/lib/write-project-status.mjs',
  // S186 (founder-flagged) — no-OS-window spawn guard. BROADENED S187: the PRIMARY
  // invariant is now no direct child_process import outside the hardened wrapper
  // (the S186 shell-true-only rule missed plain spawn-of-node, the real storm).
  'scripts/check-windows-hide.mjs',
  // S187 (founder-flagged, window-storm hard root-fix) — every repo gets the hardened
  // child_process drop-in + the runtime preload shim + the one-shot codemod that rewires
  // its scripts off raw child_process. apply-pending-propagation runs the codemod at the
  // repo's /start so the fix is ENFORCED (every spawn windowsHide:true), not just present.
  'scripts/lib/git-window-guard.mjs',
  'scripts/lib/safe-spawn.mjs',
  'scripts/lib/windows-hide-shim.cjs',
  'scripts/codemod-safe-spawn.mjs',
  'scripts/install-git-window-guard.mjs',
  // S186 (founder directive) — CANON-044 enforcement: verifies every repo's
  // agent-facing surfaces carry the visual Wave (Wave 1/Wave 2) task-list mandate.
  'scripts/check-canon-044-waves.mjs',
  // S190 [SIL S189 #1] — append-only context-file wipe guard. This guard was the
  // recurring root cause behind THREE re-filed ECOSYSTEM items (S185 propagate,
  // S186 #1 appendOnlyPreserved, S189 #1 generated-file exemption): the guard lib
  // lives in studio-ops but was never in the propagation closure (its consumers —
  // closeout-autopilot / run-doctor — don't propagate), so every fix to it had to
  // be hand-queued and kept regrowing. Carrying it as a top-level manifest entry
  // (the same standalone-guard precedent as check-windows-hide / check-canon-044)
  // makes the current content — incl. the order-agnostic appendOnlyPreserved check,
  // the CANON-001 rolling-status exemption, AND the GENERATED/isGeneratedWiped
  // content-shape exemption — coherent-by-construction in every repo's next drain.
  // Its only local import (safe-spawn.mjs) is already in the closure above.
  'scripts/lib/context-wipe-guard.mjs',  // S229 [SIL S191 #1] — test runner + failures-sidecar verdict reader must
  // propagate together. The sidecar reader is already consumed by doctor and
  // Launch Control; carrying run-tests preserves the producer/consumer contract
  // across sibling repos instead of leaving each repo with divergent test truth.
  'scripts/run-tests.mjs',
  'scripts/lib/test-sidecar-summary.mjs',
  // S190 (founder directive — Obelisk P3) — the Obelisk Secret Broker (CANON-021).
  // Propagating the broker lib to every repo is Obelisk Phase 3 — every repo s
  // agents use the same broker against the studio-ops gateway. Safe to ship
  // studio-wide: it deny-by-defaults when a repo has no portfolio/obelisk-policy.json
  // (an inert, safe broker), marks receipts UNSIGNED rather than crashing when the
  // signing key is absent, and its only local import (secrets.mjs) is already in the
  // closure above. Per-repo activation (policy file + keys in the shared gateway) is
  // a deliberate opt-in downstream of mere code presence. Hub stays Obelisk
  // source-of-truth (CANON-021); this only ships the gateway-wrapping consumer lib.
  'scripts/lib/obelisk-broker.mjs',
  // S430 (recipient requests from Envolt and VEILOS) — independent-review receipts. ROOT is
  // the copy of its own repo, so a recipient writes its own portfolio/ops receipt ledger.
  // Its only local import is the dependency-free lib/review-categories.mjs.
  'scripts/record-review.mjs',
];

/**
 * Resolve a relative import specifier to a repo-relative .mjs/.js path.
 * Returns null for bare/node specifiers.
 */
function resolveLocalImport(fromAbs, spec, studioOpsRoot) {
  if (!spec.startsWith('.')) return null;
  let abs = path.resolve(path.dirname(fromAbs), spec);
  if (!/\.(mjs|js|json)$/.test(abs)) {
    if (fs.existsSync(abs + '.mjs')) abs += '.mjs';
    else if (fs.existsSync(abs + '.js')) abs += '.js';
    else abs += '.mjs';
  }
  if (!fs.existsSync(abs)) return null;
  const rel = path.relative(studioOpsRoot, abs).split(path.sep).join('/');
  if (rel.startsWith('..')) return null; // outside the repo — never propagate
  return rel;
}

/**
 * Walk the import graph of the manifest ENTRY points and return the full
 * transitive set of local script files (entries + every local .mjs/.js they
 * import, recursively). This makes propagation coherent-by-construction: adding
 * an import to any propagated script automatically propagates its new dependency,
 * so a sibling can never receive a module without the modules it needs (the
 * S182 root cause of broken `/start` renderers — model-router shipped without
 * turn-classifier). Pure function of the source tree; no manual list to drift.
 */
export const PROTOCOL_RUNTIME_DEPENDENCIES = Object.freeze({
  // S432 (Envolt 01K8FBJHOL): step 12 runs select-contract-tests.mjs; recipients received
  // the hook without it and failed their first push with MODULE_NOT_FOUND. Its lib
  // (contract-test-selector) follows by the import closure.
  'scripts/git-hooks/pre-push': ['scripts/check-push-committed-secrets.mjs', 'scripts/check-agent-surface-integrity.mjs', 'scripts/check-supply-chain-baseline.mjs', 'scripts/select-contract-tests.mjs'],
});

export function protocolScriptClosure(studioOpsRoot) {
  const seen = new Set();
  const out = new Set();
  const stack = [...PROTOCOL_SCRIPTS];
  while (stack.length) {
    const rel = stack.pop();
    if (seen.has(rel)) continue;
    seen.add(rel);
    const abs = path.join(studioOpsRoot, rel);
    if (!fs.existsSync(abs)) continue;
    out.add(rel);
    for (const dep of PROTOCOL_RUNTIME_DEPENDENCIES[rel] || []) if (!seen.has(dep)) stack.push(dep);
    let src;
    try { src = fs.readFileSync(abs, 'utf8'); } catch { continue; }
    // S369 review r2 — the shared scanner: it also reads side-effect imports (`import './x'`)
    // and strips `?query` / `#fragment`, both of which the regex that lived here missed.
    for (const spec of localImportSpecifiers(src)) {
      const dep = resolveLocalImport(abs, spec, studioOpsRoot);
      if (dep && !seen.has(dep)) stack.push(dep);
    }
  }
  return [...out].sort();
}

/** Local imports of one canonical file, as repo-relative paths. */
function localImportsOf(studioOpsRoot, rel) {
  const abs = path.join(studioOpsRoot, rel);
  let src;
  try { src = fs.readFileSync(abs, 'utf8'); } catch { return []; }
  const out = [...(PROTOCOL_RUNTIME_DEPENDENCIES[rel] || [])];
  for (const spec of localImportSpecifiers(src)) {
    const dep = resolveLocalImport(abs, spec, studioOpsRoot);
    if (dep) out.push(dep);
  }
  return out;
}

/**
 * S367 — a partial update must never leave a broken import. A file Studio Ops would
 * update is HELD when anything it imports (transitively, within the propagated set) is
 * held: the new version may call an export the recipient's own copy of that dependency
 * does not have (Vorn S382 lost `atomicWriteJson` exactly this way). Fixed point over the
 * plan; held rows get verdict 'held-by-dependency' with the conflict that holds them.
 */
export function holdDependentsOfConflicts(studioOpsRoot, plan, { importsOf = (rel) => localImportsOf(studioOpsRoot, rel) } = {}) {
  const held = new Map(plan.filter((r) => CONFLICT_VERDICTS.has(r.verdict)).map((r) => [r.rel, r.rel]));
  if (!held.size) return plan;
  const writable = plan.filter((r) => r.verdict === 'create' || r.verdict === 'update');
  const deps = new Map(writable.map((r) => [r.rel, importsOf(r.rel)]));
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of writable) {
      if (held.has(r.rel)) continue;
      const blocker = deps.get(r.rel).find((d) => held.has(d));
      if (blocker) { held.set(r.rel, held.get(blocker)); changed = true; }
    }
  }
  return plan.map((r) => (held.has(r.rel) && (r.verdict === 'create' || r.verdict === 'update')
    ? { ...r, verdict: 'held-by-dependency', heldBy: held.get(r.rel) }
    : r));
}

/** Local imports of a recipient's OWN copy of a file, as repo-relative paths. */
function recipientLocalImports(row) {
  if (row.target == null) return [];
  const dir = path.posix.dirname(String(row.rel).replace(/\\/g, '/'));
  return localImportSpecifiers(Buffer.from(row.target).toString('utf8'))
    .filter((spec) => spec.startsWith('.'))
    .map((spec) => path.posix.normalize(path.posix.join(dir, spec)))
    .map((rel) => (/\.(mjs|cjs|js|json)$/.test(rel) ? rel : `${rel}.mjs`));
}

const CARRIES_CANONICAL = new Set(['create', 'update', 'unchanged']);

/**
 * S372 [audit #10] — the other direction of the rule above. The closure ships a file
 * because a manifest entry imports it. When the recipient owns that entry (or it is held),
 * the entry is not delivered — but the files only it imported were still CREATED there,
 * where nothing imports them. Seamline received capability-probe-specs.mjs (it names a
 * provider endpoint), capability-probe-runner.mjs and model-routing.mjs exactly that way,
 * behind its own secrets.mjs / probe-capability.mjs / detect-session-mode.mjs, and its
 * content scan refused all three.
 *
 * A closure-only file the recipient does not have is delivered only when something in the
 * recipient will import it after this drain: a canonical file it holds or is about to
 * receive, or its own version of a held file. Fixed point, so a dependency of a withheld
 * file is withheld with it. Narrow on purpose:
 *   · manifest ENTRIES are never withheld — they are delivered for their own sake;
 *   · only 'create' is withheld — a file the recipient already holds is left to the
 *     ownership plan, never orphaned or removed by this rule;
 *   · the row is reported ('withheld-no-importer', with the importers that were held),
 *     never dropped silently. The next drain delivers it the moment an importer lands.
 */
export function withholdOrphanedDependencies(studioOpsRoot, plan, {
  importsOf = (rel) => localImportsOf(studioOpsRoot, rel),
  entries = PROTOCOL_SCRIPTS,
  recipientImportsOf = recipientLocalImports,
} = {}) {
  const entrySet = new Set(entries);
  const candidates = plan.filter((r) => r.verdict === 'create' && !entrySet.has(r.rel));
  if (!candidates.length) return plan;
  const canonical = plan.filter((r) => CARRIES_CANONICAL.has(r.verdict)).map((r) => [r.rel, importsOf(r.rel)]);
  const kept = plan.filter((r) => !CARRIES_CANONICAL.has(r.verdict)).flatMap((r) => recipientImportsOf(r));
  const withheld = new Set();
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of candidates) {
      if (withheld.has(c.rel)) continue;
      const used = kept.includes(c.rel)
        || canonical.some(([rel, deps]) => rel !== c.rel && !withheld.has(rel) && deps.includes(c.rel));
      if (!used) { withheld.add(c.rel); changed = true; }
    }
  }
  if (!withheld.size) return plan;
  const importersOf = (rel) => plan.filter((r) => r.rel !== rel && importsOf(r.rel).includes(rel))
    .map((r) => `${r.rel} (${withheld.has(r.rel) ? 'withheld-no-importer' : r.verdict})`);
  return plan.map((r) => (withheld.has(r.rel) ? { ...r, verdict: 'withheld-no-importer', importers: importersOf(r.rel) } : r));
}

/**
 * Copy every propagated script (the full import CLOSURE of the manifest entries)
 * from studioOpsRoot into targetRoot. Skips identical files. Returns { copied, details }.
 */
export function copyProtocolScripts(studioOpsRoot, targetRoot, { apply = true, force = false, historyRun = null, deletedRun = null } = {}) {
  let copied = 0;
  const details = [];
  // S262 — VERIFY AFTER WRITE. Previously this counted writes and reported the
  // count as success. A count is an intention, not an outcome: propagation lands
  // in a sibling's WORKING TREE and is never committed, so any `git checkout`,
  // `reset`, or stash in that repo silently reverts it. VEILOS received the
  // context-meter fix and lost it the same evening, while the run still reported
  // "Copied: 1136". Every propagation claim in this repo's history rests on that
  // same unverified count.
  //
  // Re-reading the destination cannot prove durability against a LATER revert —
  // nothing in-process can — but it does prove the bytes landed, and it separates
  // "wrote and confirmed" from "wrote and hoped". Durability is a follow-up
  // question, answered by re-checking the receipt in a later session.
  const verified = [];
  const failed = [];
  // S367 — RECIPIENT OWNERSHIP. This loop used to overwrite every differing file, which
  // erased VEILOS's and Vorn's tested native code three times (lib/propagation-ownership).
  // A file is written only when the recipient's copy is absent or is a version Studio
  // Ops shipped; anything else is a conflict, reported and left alone.
  const conflicts = [];
  // S372 — closure-only files with no importer in this recipient. Not conflicts (nothing of
  // the recipient's was refused) and not copies: reported in their own list.
  const withheld = [];
  const rows = protocolScriptClosure(studioOpsRoot)
    .filter((rel) => fs.existsSync(path.join(studioOpsRoot, rel)))
    .map((rel) => ({ rel, source: fs.readFileSync(path.join(studioOpsRoot, rel)), targetPath: path.join(targetRoot, rel) }));
  // S400 — one canonical history walk per run for the whole closure, not one per recipient.
  if (historyRun == null) primeCanonicalBlobHistory(studioOpsRoot, rows.map((r) => r.rel));
  const plan = withholdOrphanedDependencies(studioOpsRoot,
    holdDependentsOfConflicts(studioOpsRoot, planGuardedCopy(studioOpsRoot, targetRoot, rows, { force, historyRun, deletedRun })));
  for (const row of plan) {
    const { rel, verdict } = row;
    const dst = row.targetPath;
    const srcContent = row.source;
    if (verdict === 'unchanged') continue;
    if (verdict === 'withheld-no-importer') { withheld.push({ rel, verdict, importers: row.importers }); continue; }
    if (CONFLICT_VERDICTS.has(verdict) || verdict === 'held-by-dependency') { conflicts.push({ rel, verdict, ...(row.heldBy ? { heldBy: row.heldBy } : {}) }); continue; }
    if (apply) {
      try {
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.writeFileSync(dst, srcContent);
        // Read the bytes BACK. A write that threw nothing can still not be there.
        const after = fs.readFileSync(dst);
        if (after.equals(srcContent)) verified.push(rel);
        else failed.push({ rel, reason: 'content mismatch after write' });
      } catch (e) {
        failed.push({ rel, reason: String(e.message).slice(0, 80) });
      }
    }
    copied++;
    details.push(rel);
  }
  // `copied` retains its historical meaning (files attempted) so existing callers
  // do not silently change behaviour; `verified`/`failed` are the honest outcome.
  return { copied, details, verified: verified.length, failed, verifiedPaths: verified, conflicts, withheld };
}

/**
 * Queue a lock-skipped repo in PENDING_PROPAGATION.json (CDR-S119.5 —
 * propagation never leaves the founder to re-run). Dedupes by slug+change.
 */
// S389 [audit #1] — a residual entry a drain left for retry; one definition (review S389 #2).
export { isHeldRetry, queuedSince } from './fleet-propagation-freshness.mjs';

/**
 * S389 — read-modify-write of the queue under a short exclusive lock, re-reading at write
 * time. Recipients drain concurrently (8 drains in 2 minutes on 2026-10-19), and each read
 * the queue at start and wrote it whole at end: seamline and living-protocol drained, and a
 * later drainer's stale copy put both back. `mutate(q)` edits q in place.
 * S391 — owner identity, dead-owner recovery and admission serialization prevent a
 * slow live writer from being stolen. Unknown/legacy owners fail closed.
 */
export function updatePendingQueue(studioOpsRoot, mutate, lockOptions) {
  const queuePath = path.join(studioOpsRoot, 'portfolio', 'PENDING_PROPAGATION.json');
  const lease = acquirePendingQueueLock(`${queuePath}.lock`, lockOptions);
  let temp;
  try {
    let q;
    try { q = JSON.parse(fs.readFileSync(queuePath, 'utf8')); }
    catch (e) {
      if (e.code !== 'ENOENT') throw e; // a torn or unreadable queue is never replaced with an empty one
      q = { _comment: 'Deferred propagation queue. Repos that were lock-skipped during a propagation run land here. The next /start in each repo auto-detects and applies pending changes.', schemaVersion: '1.0', queue: [] };
    }
    q.queue = q.queue || [];
    // S390 review r1 #6 — a mutate that returns false changed nothing: no write, no churn.
    const result = mutate(q);
    if (result && typeof result.then === 'function') {
      Promise.resolve(result).catch(() => {});
      throw new Error('PENDING_PROPAGATION mutator must be synchronous');
    }
    lease.assertHeld();
    if (result === false) return q;
    temp = `${queuePath}.${lease.owner.token}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(q, null, 2) + '\n');
    lease.assertHeld();
    fs.renameSync(temp, queuePath);
    return q;
  } finally {
    if (temp) fs.rmSync(temp, { force: true });
    lease.release();
  }
}

/**
 * S389 [audit #1] — the identity of a held outcome: which changes asked for retry, with what
 * effect and which held rows. An unchanged fingerprint on a retry means nothing new happened.
 */
export function drainRetryFingerprint(retryChanges = [], effects = {}, heldConflicts = []) {
  if (!retryChanges.length) return null;
  return crypto.createHash('sha256').update(JSON.stringify({
    effects: retryChanges.map((c) => `${c}=${effects[c]}`).sort(),
    held: heldConflicts.filter((c) => retryChanges.includes(c.change)).map((c) => `${c.change}|${c.rel}|${c.verdict}`).sort(),
  })).digest('hex').slice(0, 16);
}

/**
 * Identity of the request a queue consumer actually observed. Generation tokens
 * protect same-millisecond refreshes; legacy rows still compare lanes/time/source.
 * Retry metadata is a revision too, even when the request generation is unchanged.
 * Excluding it is only for distinguishing a new request from a newer held attempt.
 */
export function pendingEntryIdentity(row, { includeRetry = true } = {}) {
  if (!row) return null;
  return JSON.stringify([row.generation ?? null, row.queuedAt ?? null,
    row.sourceCommit ?? null, [...(row.changesPending || [])].sort(),
    ...(includeRetry ? [row.retry ?? null] : [])]);
}

/**
 * S389 — settle one recipient's drained entry in the queue AS IT IS NOW (mutates q). Clears
 * the entry the drain consumed; keeps a `retry` residual for changes that asked for one; an
 * a replacement request or newer held retry since the drain read it is retained.
 * @returns {{ requeued: boolean, retryEntry: object|null, state: 'cleared'|'held'|'requeued'|'already-cleared' }}
 */
export function settleDrainedEntry(q, { slug, entry, retryChanges = [], effects = {}, fingerprint = null, retryPolicy = null, now = new Date().toISOString() }) {
  const current = q.queue.find((e) => e.slug === slug);
  // An absent row was cleared by another drain. In particular, a late held
  // result must not recreate it. Retry attempts are generations too: a newer
  // held verdict can share queuedAt/source with the consumed request.
  if (!current) return { requeued: false, retryEntry: null, state: 'already-cleared' };
  // Tokens distinguish meaningful producer writes even within one millisecond.
  // Legacy rows have no token: compare their lanes/source/time conservatively.
  // A newer retry revision must survive even within the same request generation.
  const sameRequest = pendingEntryIdentity(current, { includeRetry: false }) === pendingEntryIdentity(entry, { includeRetry: false });
  const requeued = pendingEntryIdentity(current) !== pendingEntryIdentity(entry);
  if (requeued) {
    // Only a superseding pending request drops the consumed request's old age.
    // A newer held retry keeps its existing metadata and wait age unchanged.
    if (!sameRequest && !current.retry) delete current.firstQueuedAt;
    return { requeued, retryEntry: null, state: 'requeued' };
  }
  q.queue = q.queue.filter((e) => e.slug !== slug);
  if (!retryChanges.length) return { requeued, retryEntry: null, state: 'cleared' };
  const priorAttempts = Number.isSafeInteger(entry.retry?.attempts) && entry.retry.attempts >= 0 ? entry.retry.attempts : 0;
  const retryEntry = {
    slug, changesPending: [...retryChanges], queuedAt: entry.queuedAt, sourceCommit: entry.sourceCommit,
    ...(entry.generation ? { generation: entry.generation } : {}),
    retry: { heldSince: entry.retry?.heldSince || now, lastAttemptAt: now, attempts: priorAttempts + 1, fingerprint, effects: Object.fromEntries(retryChanges.map((c) => [c, effects[c]])), ...(retryPolicy || {}) },
  };
  q.queue.push(retryEntry);
  return { requeued, retryEntry, state: 'held' };
}

export function queuePendingPropagation(studioOpsRoot, slug, change = 'protocol-scripts', sourceCommit = 'HEAD') {
  return updatePendingQueue(studioOpsRoot, (q) => queueChange(q, slug, change, sourceCommit)).queue.length;
}

/**
 * Add `change` to `slug`'s entry in an already-read queue `q` (call it inside updatePendingQueue).
 * S390 [audit #1] · closes [SIL][S389 #1] — the ONE merge rule for every queue writer:
 *   - a meaningful write gets a unique generation and refreshes queuedAt, so settleDrainedEntry tells a mid-drain append
 *     from the entry it drained (three producers kept the old queuedAt, so a concurrent
 *     settle deleted the change they had just added). The one exception is a re-queue of a
 *     change already pending at the SAME commit sha with no retry: nothing new for a drain,
 *     so the age of a recipient that has not drained is kept. A symbolic source (HEAD,
 *     WORKTREE, a label) is never that exception — the drain copies the live tree, so the
 *     same label can carry new bytes (review S390 r1 #1);
 *   - the incoming source always replaces the bound one: the drain applies what the newest
 *     request names, and a label must read source-unbound in the plan, never inherit a sha
 *     it will not apply (review S390 r1 #2);
 *   - a merge deletes `retry` (S389: a fresh delivery supersedes a held residue).
 * @returns {'added'|'merged'|'unchanged'}
 */
export function queueChange(q, slug, change, sourceCommit = 'HEAD', { reason, now = new Date().toISOString() } = {}) {
  q.generatedAt = now;
  const existing = q.queue.find(e => e.slug === slug);
  if (!existing) {
    q.queue.push({ slug, changesPending: [change], ...(reason ? { reason } : {}), queuedAt: now, sourceCommit, generation: crypto.randomUUID() });
    return 'added';
  }
  const pending = existing.changesPending || [];
  const changed = !pending.includes(change) || !SHA40.test(String(sourceCommit)) || sourceCommit !== existing.sourceCommit || existing.retry !== undefined;
  // review S390 r2 #1 — the age of the oldest undrained request survives the queuedAt refresh.
  // A held retry residue was drained, so a delivery on top of it starts a new wait.
  if (changed) existing.firstQueuedAt = existing.retry !== undefined ? now : (existing.firstQueuedAt ?? existing.queuedAt ?? now);
  existing.changesPending = [...new Set([...pending, change])];
  existing.sourceCommit = sourceCommit;
  // An entry's reason describes the changes already in it; a merge never overwrites it.
  if (reason && !existing.reason) existing.reason = reason;
  // S389 — a fresh delivery supersedes a drained-but-held retry residue: it must drain in full.
  delete existing.retry;
  if (!changed) return 'unchanged';
  existing.generation = crypto.randomUUID();
  existing.queuedAt = now;
  return 'merged';
}
const SHA40 = /^[0-9a-f]{40}$/;
