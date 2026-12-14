#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { spawnSync } from "./lib/safe-spawn.mjs";
import { buildTestReceipt, parseTapSummary, writeTestReceiptAtomic } from "./lib/test-receipt.mjs";
import {
  buildTestProgress,
  clearTestProgress,
  inspectTestProgress,
  resolveShardTimeoutMs,
  writeTestProgressAtomic
} from "./lib/test-progress.mjs";

export const SHARDS = {
  core: [
    "test/identity-metadata-snapshot.test.js",
    "test/player-family-identity.test.js",
    "test/player-torso-craft-current.test.js",
    "test/current-character-mass-fit.test.js",
    "test/headless-regular-medical.test.js",
    "test/admitted-regular-reconciliation.test.js",
    "test/admitted-pension-service.test.js",
    "test/admitted-pre-rollover-recovery.test.js",
    "test/admitted-postseason-recovery.test.js",
    "test/regular-medical-recovery.test.js",
    "test/regular-injury-accrual.test.js",
    "test/admitted-injury-payroll.test.js",
    "test/admitted-source-year-payroll.test.js",
    "test/offseason-medical-calendar.test.js",
    "test/admitted-injury-continuation.test.js",
    "test/player-capacity-study.test.js",
    "test/player-structured-hair.test.js",
    "test/player-static-definition.test.js",
    "test/player-shared-head.test.js",
    "test/player-surface-lighting.test.js",
    "test/injury-claim-negotiation.test.js",
    "test/practice-contract-term.test.js",
    "test/injury-salary-claims.test.js",
    "test/annual-injury-command-readiness.test.js",
    "test/annual-admitted-injury-transition.test.js",
    "test/pre-rollover-medical-calendar.test.js",
    "test/elevation-injury-pay.test.js",
    "test/standard-elevation-games.test.js",
    "test/standard-elevation-commands.test.js",
    "test/standard-elevations.test.js",
    "test/player-recorded-anatomy.test.js",
    "test/measurement-provenance-snapshot.test.js",
    "test/nfl-elevation-salary.test.js",
    "test/hall-of-fame-batch.test.js",
    "test/cpu-market-funding.test.js",
    "test/cpu-retention-funding.test.js",
    "test/player-cut-motion.test.js",
    "test/player-gray-fibers.test.js",
    "test/player-facial-pigment.test.js",
    "test/player-torso-envelope.test.js",
    "test/player-limb-contours.test.js",
    "test/player-proximal-joins.test.js",
    "test/player-hair-volume.test.js",
    "test/player-beard-volume.test.js",
    "test/player-continuous-hair-fallback.test.js",
    "test/player-continuous-hair-identity.test.js",
    "test/player-continuous-hair.test.js",
    "test/player-occupied-hair.test.js",
    "test/player-relaxed-hand-form.test.js",
    "test/player-scalp-volume.test.js",
    "test/player-whole-head-form.test.js",
    "test/player-long-texture-volume.test.js",
    "test/player-facial-hair-form.test.js",
    "test/player-crown-surface.test.js",
    "test/player-body-3d.test.js",
    "test/player-body-animation-3d.test.js",
    "test/player-character-3d.test.js",
    "test/player-limb-sweep.test.js",
    "test/player-torso-surface-3d.test.js",
    "test/player-body-batching.test.js",
    "test/player-limb-sweep-cpu.test.js",
    "test/player-extremities-3d.test.js",
    "test/triangle-solid-volume.test.js",
    "test/player-head-poles.test.js",
    "test/player-hair-arrangement.test.js",
    "test/player-individual-anatomy.test.js",
    "test/player-regional-body-shape.test.js",
    "test/player-regional-sections.test.js",
    "test/player-body-measurement-tails.test.js",
    "test/player-regional-limbs.test.js",
    "test/player-measured-rig.test.js",
    "test/player-fine-face.test.js",
    "test/player-face-lighting.test.js",
    "test/player-side-grooming.test.js",
    "test/cpu-draft-depth.test.js",
    "test/cpu-draft-scouting.test.js",
    "test/practice-contract-pay.test.js",
    "test/player-portrait-features.test.js",
    "test/player-iris-rendering.test.js",
    "test/player-physique-side.test.js",
    "test/nfl-roster-backstop-affordability.test.js",
    "test/nfl-cap-year-boundary.test.js",
    "test/player-visual-identity.test.js",
    "test/position-evaluation.test.js",
    "test/stat-snapshot.test.js",
    "test/player-talent-distribution.test.js",
    "test/player-identity.test.js",
    "test/player-measurements.test.js",
      "test/player-hand-length.test.js",
      "test/player-motion.test.js",
      "test/player-side-appearance.test.js",
      "test/player-motion-surfaces.test.js",
    "test/player-workouts.test.js",
    "test/nfl-season-economics.test.js",
    "test/nfl-contract-market.test.js",
    "test/living-potential.test.js",
    "test/session109-moment-card.test.js",
    "test/session109-first-season-contract.test.js",
    "test/session127-first-season-contract.test.js",
    "test/session109-team-crest.test.js",
    "test/session101-cap-authority.test.js",
    "test/session101-league-economy.test.js",
    "test/session102-contract-proration.test.js",
    "test/session102-gated-population.test.js",
    "test/session102-potential-centre.test.js",
    "test/session104-fieldable-depth.test.js",
    "test/session107-position-relative-potential.test.js",
    "test/session108-development-outlook.test.js",
    "test/session108-draft-board-fog.test.js",
    "test/session108-elite-composition.test.js",
    "test/session108-offseason-development-report.test.js",
    "test/api.test.js",
    "test/architect-mastery-portfolio.test.js",
    "test/calibration.test.js",
    "test/coverage-depth-ratings.test.js",
    "test/generated-league-presentation.test.js",
    "test/offseason-calendar.test.js",
    "test/offseason-surfaces.test.js",
    "test/pass-structure-regression.test.js",
    "test/progression-parity.test.js",
    "test/progression-watch.test.js",
    "test/quarterback-depth-ratings.test.js",
    "test/ratings-regression.test.js",
    "test/s4-systems.test.js",
    "test/season-value-authority.test.js",
    "test/session90-development-environment.test.js",
    "test/session91-potential-reversion.test.js",
    "test/session93-owner-capital-authority.test.js",
    "test/session94-rival-front-office.test.js",
    "test/situational-playcalling.test.js",
    "test/snapshot-migration.test.js",
    "test/standings-tiebreaker.test.js",
    "test/stats-regression.test.js",
    "test/weekly-challenge-score.test.js",
    "test/community-challenge-board.test.js",
    "test/world-state-next-step.test.js"
  ],
  runtime: [
    "test/nfl-reserve-api.test.js",
    "test/nfl-reserve-lists.test.js",
    "test/practice-squad-injured.test.js",
    "test/postseason-reserve-absences.test.js",
    "test/session114-draft-persona.test.js",
    "test/situational-calls.test.js",
    "test/session113-gm-archetype.test.js",
    "test/session113-league-lens.test.js",
    "test/session113-look-ahead.test.js",
    "test/session113-operating-statement.test.js",
    "test/session113-potential-fog.test.js",
    "test/session113-server-hardening.test.js",
    "test/session113-sim-watch-field.test.js",
    "test/session112-advisor-evidence.test.js",
    "test/session112-complete-trade-law.test.js",
    "test/session112-worker-durability.test.js",
    "test/session112-client-session-recovery.test.js",
    "test/session112-signing-evidence.test.js",
    "test/session111-cpu-trade-market.test.js",
    "test/news-voice.test.js",
    "test/player-comparables.test.js",
    "test/season-luck.test.js",
    "test/s137-theme-motion.test.js",
    "test/s138-sitemap-clean.test.js",
    "test/s138-streak-and-podium.test.js",
    "test/s138-breakpoint-scale.test.js",
    "test/session109-front-office-advisor.test.js",
    "test/session109-persona-causal-trades.test.js",
    "test/session109-worker-transport-contract.test.js",
    "test/session109-live-standings.test.js",
    "test/session101-restore-and-rewind.test.js",
    "test/session127-rewind-retention.test.js",
    "test/session101-trade-deadline.test.js",
    "test/session102-free-agent-pool.test.js",
    "test/session102-lazy-frenzy-board.test.js",
    "test/session103-league-identity.test.js",
    "test/session102-staff-and-bye.test.js",
    "test/action-coordinator.test.js",
    "test/advance-week-command.test.js",
    "test/session89-franchise-economy-truth.test.js",
    "test/session87-franchise-truth.test.js",
    "test/session86-core-loop-truth.test.js",
    "test/session86-snapshot-parity.test.js",
    "test/architect-focus-review.test.js",
    "test/architect-cut.test.js",
    "test/lineup-practice.test.js",
    "test/architect-focus-review-browser.test.js",
    "test/architect-plan-rehearsal.test.js",
    "test/architect-thesis-handler.test.js",
    "test/architect-thesis.test.js",
    "test/architect-thesis-browser-wiring.test.js",
    "test/authority-epoch.test.js",
    "test/browser-memory-scope.test.js",
    "test/reward-layer.test.js",
    "test/install-and-auto-highlights.test.js",
    "test/rival-gm-persona.test.js",
    "test/beta-feedback.test.js",
    "test/contextual-feedback.test.js",
    "test/optional-storage-resilience.test.js",
    "test/box-score-presentation.test.js",
    "test/browser-save-store.test.js",
    "test/hybrid-save-store.test.js",
    "test/browser-wiring.test.js",
    "test/desk-groups.test.js",
    "test/player-copy-vocabulary.test.js",
    "test/client-diagnostics.test.js",
    "test/button-action-contracts.test.js",
    "test/league-story-export.test.js",
    "test/challenge-codes.test.js",
    "test/weekly-challenge.test.js",
    "test/deadline-practice.test.js",
    "test/attribute-categories.test.js",
    "test/coaching-lineage-authority.test.js",
    "test/create-api-client.test.js",
    "test/community-event-contract.test.js",
    "test/community-telemetry-consent.test.js",
    "test/community-aggregate.test.js",
    "test/community-server.test.js",
    "test/community-human-check.test.js",
    "test/league-pulse.test.js",
    "test/physical-profile.test.js",
    "test/body-program.test.js",
    "test/drive-chart.test.js",
    "test/gm-legacy-ledger.test.js",
    "test/player-share-card.test.js",
    "test/site-stylesheet-subset.test.js",
    "test/draft-retrospective.test.js",
    "test/community-store.test.js",
    "test/community-resilience.test.js",
    "test/daily-board-save-transfer.test.js",
    "test/html-escape-helpers.test.js",
    "test/save-import-size-cap.test.js",
    "test/deterministic-ids.test.js",
    "test/decision-anthology.test.js",
    "test/decision-archive.test.js",
    "test/draft-agency.test.js",
    "test/co-gm-briefing.test.js",
    "test/co-gm-briefing-schema.test.js",
    "test/draft-war-room.test.js",
    "test/file-save-store.test.js",
    "test/exact-surface-navigation.test.js",
    "test/franchise-command-center.test.js",
    "test/franchise-scope-contract.test.js",
    "test/fast-sim-checkpoints.test.js",
    "test/fast-sim-architect-policy.test.js",
    "test/gm-decision-commitments.test.js",
    "test/gm-decision-authority.test.js",
    "test/gm-decision-expansion.test.js",
    "test/gm-stewardship-report.test.js",
    "test/gist-sync-security.test.js",
    "test/gist-storage-resilience.test.js",
    "test/history-formatting.test.js",
    "test/fa-market-competition.test.js",
    "test/owner-confidence.test.js",
    "test/rival-trade-offers.test.js",
    "test/milestone-moments.test.js",
    "test/opening-contract-recovery.test.js",
    "test/second-order-s62.test.js",
    "test/second-order-s63.test.js",
    "test/inbox-persistence.test.js",
    "test/innovation-candidate-dedup.test.js",
    "test/injury-rehab-command.test.js",
    "test/launch-readiness.test.js",
    "test/local-api-runtime.test.js",
    "test/mobile-loop.test.js",
    "test/mobile-mode-recovery.test.js",
    "test/tablet-decision-deck.test.js",
    "test/mobile-weekly-intent.test.js",
    "test/modal-manager.test.js",
    "test/mentorship-covenants.test.js",
    "test/on-clock-trade-market.test.js",
    "test/opening-contract-prologue.test.js",
    "test/opening-contract-choice-matrix.test.js",
    "test/player-profile-narrative.test.js",
    "test/playtest-journey.test.js",
    "test/first-run-flow.test.js",
    "test/playtest-receipt-integrity.test.js",
    "test/player-state-storage-failure.test.js",
    "test/post-commit-hydration.test.js",
    "test/potential-visibility.test.js",
    "test/progressive-week-room.test.js",
    "test/return-digest.test.js",
    "test/franchise-scope.test.js",
    "test/season-chapters.test.js",
    "test/save-integrity.test.js",
    "test/session-lookup-indexes.test.js",
    "test/franchise-authority.test.js",
    "test/gm-career.test.js",
    "test/gm-profile.test.js",
    "test/server-routes.test.js",
    "test/server-route-split.test.js",
    "test/save-payload-budget.test.js",
    "test/snapshot-codec.test.js",
    "test/json-layouts.test.js",
    "test/press-room-truth.test.js",
    "test/opponent-aware-gameplanning.test.js",
    "test/interactive-press-conference.test.js",
    "test/coaching-market.test.js",
    "test/service-authority.test.js",
    "test/start-scenario.test.js",
    "test/transaction-display.test.js",
    "test/tactical-film-room.test.js",
    "test/tab-hydration.test.js",
    "test/team-record-truth.test.js",
    "test/tutorial-layout-stability.test.js",
    "test/session8-contract-edges.test.js",
    "test/session8-endpoints.test.js",
    "test/sim-watch-playback.test.js",
    "test/sim-watch-touch.test.js",
    "test/td-flourish.test.js",
    "test/theme-customizer.test.js",
    "test/dynasty-timeline.test.js",
    "test/cap-war-room.test.js",
    "test/audio-feedback.test.js",
    "test/marquee-badge.test.js",
    "test/spread-predictions.test.js",
    "test/prediction-corruption.test.js",
    "test/session126-trophy-continuity.test.js",
    "test/prediction-panel.test.js",
    "test/trade-deadline-frenzy.test.js",
    "test/trade-plan-authority.test.js",
    "test/trade-plan-browser-wiring.test.js",
    "test/weekly-plan-composer.test.js"
  ],
  "sim-contract": [
    "test/realism-checkpoints.test.js",
    "test/football-golden-master.test.js",
    "test/sport-conformance-football.test.js",
    "test/sport-registry.test.js",
    "test/match-engine-contract.test.js",
    "test/nfl-overtime.test.js",
    "test/nfl-game-day-roster.test.js",
    "test/injury-clock-truth.test.js",
    "test/nfl-practice-eligibility.test.js",
    "test/nfl-player-service.test.js",
    "test/nfl-pension-service.test.js",
    "test/pension-service-snapshot.test.js",
    "test/draft-prospect-profile.test.js",
    "test/stat-schema-contract.test.js",
    "test/passer-rating.test.js",
    "test/calendar-contract.test.js",
    "test/competition-contract.test.js",
    "test/nfl-schedule-bye-window.test.js",
    "test/cpu-practice-replenishment.test.js",
    "test/undrafted-free-agency.test.js",
      "test/draft-cohort-capacity.test.js",
      "test/annual-scouting-cycle.test.js",
    "test/whole-season-management.test.js",
    "test/practice-postseason-pay.test.js",
    "test/postseason-chronology.test.js",
    "test/postseason-medical-clock.test.js",
    "test/postseason-participating-accrual.test.js",
    "test/postseason-recovery-completion.test.js",
    "test/cpu-standard-elevations.test.js",
    "test/determinism.test.js",
    "test/session89-cap-legality-regression.test.js",
    "test/bootstrap-realism-profile.test.js",
    "test/continuity-ledger.test.js",
    "test/home-field-advantage.test.js",
    "test/game-plan-depth.test.js",
    "test/hall-of-fame-ceremony.test.js",
    "test/injury-eligibility.test.js",
    "test/determinism-smoke.test.js",
    "test/e2e-session.test.js",
    "test/feature-pack-v1.test.js",
    "test/new-systems.test.js",
    "test/player-agent-negotiation.test.js",
    "test/scouting-skill-reveal.test.js",
    "test/scouting-decision-evidence.test.js",
    "test/session-actions.test.js",
    "test/snap-allocation.test.js",
    "test/session20-features.test.js",
    "test/strategy-contract-scouting.test.js",
    "test/time-capsule.test.js",
    "test/what-if-replay.test.js"
  ],
  "sim-realism": [
    "test/session92-nfl-elite-density-baseline.test.js",
    "test/monte-carlo-regression.test.js"
  ],
  long: [
    "test/realism-career-regression.test.js",
    "test/gm-career-dismissal.test.js"
  ],
  studio: [
    "test/smoke-resource-lifecycle.test.js",
    "test/recipient-tooling-adoption.test.js",
    "test/session109-public-chrome.test.js",
    "test/session109-css-tokens.test.js",
    "test/session109-dev-cors.test.js",
    "test/api-contract-parity.test.js",
    "test/audit-renderer.test.js",
    "test/session104-audit-premise-decay.test.js",
    "test/session105-brief-authority-writers.test.js",
    "test/session106-ledger-population-and-authority.test.js",
    "test/session108-ledger-retention-by-session.test.js",
    "test/card-visibility-gate.test.js",
    "test/browser-module-reachability.test.js",
    "test/script-cli-smoke.test.js",
    "test/visual-game-receipt.test.js",
    "test/browser-boot-budget.test.js",
    "test/inline-public-entry.test.js",
    "test/browser-promise-observability.test.js",
    "test/cloudflare-web-analytics.test.js",
    "test/capability-operations-authority.test.js",
    "test/closeout-board-truth.test.js",
    "test/community-deploy-config.test.js",
    "test/backend-ssh-transport.test.js",
    "test/candidate-ci-wait.test.js",
    "test/context-meter-authority.test.js",
    "test/edge-security-policy.test.js",
    "test/session94-context-budget.test.js",
    "test/session94-game-surfaces.test.js",
    "test/session94-public-surface.test.js",
    "test/read-feedback.test.js",
    "test/html-sink-ratchet.test.js",
    "test/agent-play.test.js",
    "test/session94-review-fixes.test.js",
    "test/edge-style-hash.test.js",
    "test/hosted-performance.test.js",
    "test/edge-policy-application.test.js",
    "test/launch-evidence-report.test.js",
    "test/lifecycle-coherence.test.js",
    "test/obelisk-migration-boundary.test.js",
    "test/public-compliance.test.js",
    "test/site-one-template.test.js",
    "test/public-claims.test.js",
    "test/project-authority-contract.test.js",
    "test/promotion-bind.test.js",
    "test/release-provenance.test.js",
    "test/release-authority.test.js",
    "test/release-truth.test.js",
    "test/secrets-gateway-authority.test.js",
    "test/session52-innovations.test.js",
    "test/session53-innovations.test.js",
    "test/session54-innovations.test.js",
    "test/staging-authority-reconcile.test.js",
    "test/staging-receipt.test.js",
    "test/static-module-roots.test.js",
    "test/service-worker-precache.test.js",
    "test/test-receipt.test.js",
    "test/ci-test-receipt-import.test.js",
    "test/test-shard-progress.test.js",
    "test/ui-islands.test.js",
    "test/shard-coverage.test.js",
    "test/publish-path-shard-gate.test.js",
    "test/responsive-evidence-shards.test.js",
    "test/session101-writeback-currency.test.js",
    "test/duplicate-pr-guard.test.js",
    "test/studio-protocol-smoke.test.js",
    "test/audit-completion-contract.test.js",
    "test/startup-authority-contract.test.js",
    "test/startup-sil-truth.test.js",
    "test/startup-brief-last-session.test.js",
    "test/startup-test-evidence.test.js",
    "test/session-lock-goal-binding.test.js",
    "test/session-intent-classifier.test.js",
    "test/session-authority.test.js",
    "test/task-board-parser-authority.test.js"
  ]
};

/**
 * The shards `npm test` runs — the receipt this project treats as authoritative.
 *
 * S90 folds `long` back in. It had been excluded, so `npm test` had never once
 * executed the project's three most behavioural regressions — determinism, the
 * S89 multi-season cap-legality proof, and the career-realism decade — and a
 * standing failure in the last of those sat invisible behind every "suite green"
 * claim the project has ever made. A receipt that omits the slowest and most
 * behavioural tests is not reporting on the software; it is reporting on the
 * part of the software that is quick to check.
 *
 * The sequencing this was waiting on (recorded on the task board as a founder
 * call, precisely so it would not be flipped silently) has now happened: S90
 * repaired the talent inflation at its source, `realism-career-regression`
 * passes, and including `long` no longer turns the canonical receipt red.
 *
 * It does make `npm test` materially slower — the realism decade alone runs ~12
 * minutes. That is the price of a receipt that means something, and the shard
 * timeout below is raised so a slow-but-honest shard is never misreported as a
 * failure.
 */
export const DEFAULT_SHARDS = ["core", "runtime", "sim-contract", "sim-realism", "long", "studio"];

function usage() {
  const names = Object.keys(SHARDS).join("|");
  console.error(`Usage: node scripts/run-test-shard.mjs <${names}|all|list>`);
}

export function runShard(name, {
  timeoutMs = resolveShardTimeoutMs(undefined, name),
  spawn = spawnSync,
  stdout = process.stdout,
  stderr = process.stderr
} = {}) {
  const files = SHARDS[name];
  if (!files) {
    usage();
    return { name, status: 1, summary: { valid: false, reason: "unknown shard" } };
  }

  stdout.write(`\n== ${name} shard (${files.length} files) ==\n`);
  const startedAt = Date.now();
  const result = spawn(
    process.execPath,
    // Several integration files intentionally own listeners/timers after their
    // assertions finish. Node 24 otherwise waits forever even after emitting a
    // complete green TAP summary, preventing the atomic receipt from existing.
    ["--test", "--test-isolation=none", "--test-force-exit", ...files],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, timeout: timeoutMs, killSignal: "SIGTERM" }
  );
  if (result.stdout) stdout.write(result.stdout);
  if (result.stderr) stderr.write(result.stderr);
  const durationMs = Date.now() - startedAt;
  const timedOut = result.error?.code === "ETIMEDOUT";
  const error = result.error ? {
    name: String(result.error.name || "Error").slice(0, 100),
    code: String(result.error.code || "").slice(0, 100),
    message: String(result.error.message || result.error).slice(0, 500)
  } : null;
  const signal = result.signal || null;
  const status = timedOut ? 124 : (result.status ?? 1);
  const summary = parseTapSummary(result.stdout || "");
  summary.durationMs = durationMs;
  if (timedOut) {
    summary.valid = false;
    summary.reason = `Shard exceeded the bounded ${timeoutMs}ms timeout.`;
  } else if (error || signal) {
    summary.valid = false;
    summary.reason = error
      ? `Shard process error ${error.code || error.name}: ${error.message}`
      : `Shard terminated by ${signal}.`;
  }
  if (status !== 0) {
    stderr.write(`\nShard termination: ${JSON.stringify({ name, status, childExitCode: result.status ?? null, signal, error, timedOut, durationMs })}\n`);
  }
  return {
    name,
    status,
    childExitCode: result.status ?? null,
    signal,
    error,
    timedOut,
    durationMs,
    summary
  };
}

function executeWithProgress(command, shardNames, { writeGreenReceipt = false, run = runShard } = {}) {
  const root = process.cwd();
  const startedAt = new Date().toISOString();
  const timeoutMs = resolveShardTimeoutMs();
  const completed = [];
  const update = (status, currentShard, failure = null) => writeTestProgressAtomic(root, buildTestProgress({
    command,
    requestedShards: shardNames,
    completedShards: completed,
    currentShard,
    status,
    startedAt,
    timeoutMs: currentShard ? resolveShardTimeoutMs(undefined, currentShard) : timeoutMs,
    failure
  }));

  for (const name of shardNames) {
    update("running", name);
    const result = run(name, { timeoutMs: resolveShardTimeoutMs(undefined, name) });
    completed.push(result);
    if (result.status !== 0) {
      update(result.timedOut ? "timed-out" : "failed", name, {
        shard: name,
        exitCode: result.status,
        childExitCode: result.childExitCode,
        signal: result.signal,
        error: result.error,
        reason: result.summary?.reason || "shard failed"
      });
      return result.status;
    }
    update("running", null);
  }

  if (writeGreenReceipt) {
    const receipt = buildTestReceipt({ root, command, shards: completed });
    const receiptPath = writeTestReceiptAtomic(root, receipt);
    console.log(`\nDirect test receipt: ${receipt.passed}/${receipt.total} -> ${receiptPath}`);
  }
  clearTestProgress(root);
  return 0;
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

export function runTestShardCli(requested = process.argv[2] || "all", { run = runShard } = {}) {
  if (requested === "--help" || requested === "-h") {
    usage();
    return 0;
  }

  if (requested === "list") {
    for (const [name, files] of Object.entries(SHARDS)) {
      console.log(`${name}: ${files.join(", ")}`);
    }
    return 0;
  }

  if (requested === "status") {
    console.log(JSON.stringify(inspectTestProgress(process.cwd()), null, 2));
    return 0;
  }

  if (requested === "all") {
    return executeWithProgress("all", DEFAULT_SHARDS, { writeGreenReceipt: true, run });
  }

  if (requested === "full") {
    return executeWithProgress("full", Object.keys(SHARDS), { run });
  }

  return executeWithProgress(requested, [requested], { run });
}

export function main(requested, options) {
  // Let stdout/stderr drain before exiting, including large buffered shard logs.
  process.exitCode = runTestShardCli(requested, options);
}

if (isMainModule) main();
