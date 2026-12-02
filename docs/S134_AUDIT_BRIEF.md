╔═════════════════════════════════════════════════════════════════════════════════════════════╗
║  STUDIO OPS · AUDIT PRIORITY BRIEF                                                            ║
║  Session 134 · 2026-12-02 · agent: codex · repo: franchise-architect-football                 ║
╠═════════════════════════════════════════════════════════════════════════════════════════════╣
║                                                                                               ║
║  HEADLINE                                                                                     ║
║    Fix the challenge and save failures before adding another reason to play.                  ║
║                                                                                               ║
║  COMBINED PRIORITY  ████████░░   82/100                                                       ║
║  INNOVATION DENSITY ███▌░░░░░░   38/100                                                       ║
║                                                                                               ║
╚═════════════════════════════════════════════════════════════════════════════════════════════╝

  ITEMS                                                       (sorted: left × right)
  ───────────────────────────────────────────────────────────────────────────────────────────

  [1]  weekly-challenge-comparability                             COMB 9  ·  INNO 5
         ── gamification-immersion ──────────────────────────────────────────────────────────
         Keep weekly challenges comparable and rival targets in their own league. Unit and
         browser controls prove common setup despite prior Sandbox/contender settings,
         save/reload continuity, change-back refusal, legacy explanation, and unrelated rival
         suppression. The shared board remains self-reported.
         → Live public/lib/weeklyChallenge.js contains the problem boundary inspected in the fresh audit.

  [3]  continuous-realism-checkpoints                             COMB 8  ·  INNO 5
         ── observability-honesty ───────────────────────────────────────────────────────────
         Finish the same 24-season realism sample across bounded checkpoint segments. Focused
         uninterrupted versus resumed parity including source nonmutation, seed/RNG state and
         final sample count; real short integration; dispatch full scheduled contract and
         retain its actual result. Partial samples never count as completed24.
         → Live src/runtime/GameSession.js contains the problem boundary inspected in the fresh audit.

  [2]  cloud-save-round-trip                                      COMB 9  ·  INNO 4
         ── features-depth ──────────────────────────────────────────────────────────────────
         Make cloud saves round-trip beyond the truncated inline response. Real export/import
         round trips for raw and compressed saves; truncated inline controls,
         corruption/authentication, streaming oversize cancellation and a >10 MB raw save
         that compresses within the cloud cap. No new dependency.
         → Live public/lib/gistSync.js contains the problem boundary inspected in the fresh audit.

  [6]  supply-chain-baseline                                      COMB 8  ·  INNO 3
         ── security ────────────────────────────────────────────────────────────────────────
         Pin existing CI action versions and adopt the dependency cooldown baseline. All
         action pins resolve to the same existing tags, no dependency version upgrades;
         supply-chain and agent-surface checks pass on committed source; a clean isolated
         npm-ci/build succeeds with policy.
         → Live .github/dependabot.yml contains the problem boundary inspected in the fresh audit.

  [5]  recipient-tooling-compatibility                            COMB 8  ·  INNO 3
         ── sil-debt ────────────────────────────────────────────────────────────────────────
         Adopt incoming tooling without violating this project’s authority contract.
         Project-authority, marker scan, premise negative controls, incoming-contract tests
         and full Studio shard pass. Source-bound pre-edit premise/admission receipts remain
         preserved even when the native canonical recorder is unavailable.
         → Startup delivered a helper explicitly forbidden by the project authority contract.

  [4]  browser-boot-headroom                                      COMB 7  ·  INNO 3
         ── speed-organization-efficiency ───────────────────────────────────────────────────
         Move optional customization behind a lazy boundary before adding challenge logic.
         Before/after boot receipt shows reduced bytes and at least 10 KB reclaimed without
         raising budgets; theme browser controls and module reachability pass.
         → Live public/app.js contains the problem boundary inspected in the fresh audit.

  ───────────────────────────────────────────────────────────────────────────────────────────

  FOLLOW-UPS
    (none)

  BLOCKERS
    (none)
