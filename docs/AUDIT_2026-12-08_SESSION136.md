# Audit — Franchise Architect: Football — Session 136

Public-safe live-code audit. The JSON sidecar is the sole source of truth.

## Profile and review lens

- Product: — —
- Rubric: —; staging: —
- Profile source: —
- Game-loop review: tightness 8 · progression 6 · session engagement 7 · retention 6
- Evidence caveat: Three independent read-only audits of source; judgments, no cohort or retention claim.

## Ranked implementation plan

| Rank | Tier | Category | Effort | Impact | Innovation | Priority | Item and concrete recipe |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | 🔥 | observability-honesty | 5.0h | 8 | 4 | 12.8 | **site-truth-dedupe** — Move the Census explanation, early-access meaning, feedback routes and roadmap pointers to one home each; fix the shipped-kit roadmap line, the footer claim, launch-gate wording and legal dates; repair the release-note check that no longer matches CURRENT_STATE headings and prove it red with a negative control. |
| 2 | 🔥 | security | 6.0h | 9 | 4 | 12.0 | **community-endpoint-hardening** — Bound Census updates by plausibility and tighter per-address ceilings, enable the bot check by default in the compose file, apply the least-privilege database role, validate gist identifiers, and guard against new unescaped HTML writes. |
| 3 | 🔥 | ui-ux-feedback | 8.0h | 8 | 5 | 10.0 | **one-home-each-screens** — Depth chart gets its own entry, the trade block moves to Trades, news and Hall of Fame each get one home, and modes leave Settings. Island byte budgets keep 15% headroom. |
| 4 | 🔥 | ui-ux-feedback | 6.0h | 8 | 5 | 13.3 | **first-run-funnel** — One primary start with the team picker; other start paths behind a single disclosure; remove the duplicate picker, duplicate sharing prompt and one-option runtime picker; returning players see saves first. |
| 5 | 🔥 | gamification-immersion | 12.0h | 9 | 8 | 12.0 | **game-day-field** — A lazy field island driven by the existing watch director and playback: ball, line of scrimmage, first-down marker, play trails and scoring moments, with reduced-motion handling and no app-state import in the renderer. |
| 6 | 🔥 | features-depth | 10.0h | 8 | 3 | 4.8 | **career-calibration** — Measure centres from the league, declare each gate population, change one lever at a time and re-measure the same 24-season window with dispersion and tail statistics. |
| 7 | 🔥 | features-depth | 6.0h | 7 | 5 | 11.7 | **tokenless-device-transfer** — Make file export and import the primary cross-device path with a verified checksum code; keep Gist sync as an advanced option. |
| 8 | 🔥 | gamification-immersion | 8.0h | 7 | 6 | 10.5 | **daily-challenge-shared-boards** — A date-seeded daily challenge reusing weekly seed, eligibility and scoring rules. |
| 9 | ⚡ | gamification-immersion | 14.0h | 8 | 9 | 10.3 | **rival-memory-counterfactual-scout-map** — Rivals remember past dealings and say so; a season counterfactual replays one decision from a checkpoint; scouts visibly disagree inside the existing fog. |
| 10 | ⚡ | ui-ux-feedback | 7.0h | 7 | 5 | 10.0 | **player-card-depth** — Group ratings, add a written scouting report and comparable players, fogged on every path that carries a number. |
| 11 | ⚡ | ui-ux-feedback | 8.0h | 7 | 4 | 7.0 | **visual-system-pass** — Remove the shadow token set, tokenise inline colours, cover every animation with reduced-motion, one theme control. |
| 12 | ⚡ | ai-intelligence | 8.0h | 7 | 7 | 12.3 | **deterministic-voice-layer** — A seeded phrase grammar so the same event reads differently by context and persona, with no network inference. |
| 13 | ⚡ | ai-intelligence | 8.0h | 6 | 8 | 12.0 | **agent-play-protocol** — Document the observe-decide-act loop over the existing routes and exports and publish it through agents.json and llms.txt. |
| 14 | ⚡ | speed-organization-efficiency | 5.0h | 6 | 3 | 7.2 | **ci-repo-weight** — Sparse checkout that skips visual-QA images, shallow fetch where history is unused, one container build instead of two. |
| 15 | ⚡ | speed-organization-efficiency | 4.0h | 7 | 4 | 14.0 | **service-worker-coherence** — A new worker waits for the next navigation instead of taking over a running session; the module cache is versioned as a set. |
| 16 | ⚡ | ui-ux-feedback | 5.0h | 6 | 3 | 7.2 | **beta-pages** — Add help, accessibility and credits pages, a shortcuts section in guides, a fuller terms page and an age section in privacy. |
| 17 | 🧊 | observability-honesty | 3.0h | 6 | 2 | 8.0 | **dev-panels-and-jargon** — Strip developer diagnostics from the production build, give the game a real title and noindex, and replace designer wording with player wording. |
| 18 | 🧊 | features-depth | 5.0h | 6 | 4 | 9.6 | **cpu-trade-market** — Wider window and a higher seasonal ceiling, proven by measured divergence over a multi-season run. |
| 19 | 🧊 | token-cost | 3.0h | 6 | 3 | 12.0 | **context-diet** — Move superseded historical keys to an archive file that no startup path reads; keep every key a script consumes. |
| 20 | 🧊 | sil-debt | 2.0h | 5 | 3 | 15.0 | **feedback-inbox** — A read-only operator script that lists stored feedback notes. |
| 21 | 🧊 | speed-organization-efficiency | 3.0h | 6 | 2 | 8.0 | **seo-clean-urls** — Canonicals, og:url and the sitemap use the clean addresses the host serves; machine files leave the sitemap; the manifest gains an id. |
| 22 | 🧊 | observability-honesty | 1.0h | 9 | 1 | 18.0 | **founder-launch-gate** — Email delivery check, the consent decision for default-on counters, the monetization decision and founder-go are founder-run; prepare the commands. |

Combined priority: **237.7**.

## Premise verification and rejected phantom work

- No rejected candidates were recorded.

## Three recommended design moves

1. Move the Census explanation, early-access meaning, feedback routes and roadmap pointers to one home each; fix the shipped-kit roadmap line, the footer claim, launch-gate wording and legal dates; repair the release-note check that no longer matches CURRENT_STATE headings and prove it red with a negative control.
2. Bound Census updates by plausibility and tighter per-address ceilings, enable the bot check by default in the compose file, apply the least-privilege database role, validate gist identifiers, and guard against new unescaped HTML writes.
3. Depth chart gets its own entry, the trade block moves to Trades, news and Hall of Fame each get one home, and modes leave Settings. Island byte budgets keep 15% headroom.

## Execution Log

| Item | Status | Evidence |
|---|---|---|
| site-truth-dedupe | shipped-reduced | — |
| community-endpoint-hardening | shipped-reduced | — |
| one-home-each-screens | skipped-premise-corrected | — |
| first-run-funnel | shipped-reduced | — |
| game-day-field | skipped-premise-corrected | — |
| career-calibration | deferred | — |
| tokenless-device-transfer | shipped-reduced | — |
| daily-challenge-shared-boards | shipped-reduced | — |
| rival-memory-counterfactual-scout-map | shipped-reduced | — |
| player-card-depth | shipped-reduced | — |
| visual-system-pass | shipped-reduced | — |
| deterministic-voice-layer | shipped-reduced | — |
| agent-play-protocol | shipped | — |
| ci-repo-weight | shipped-reduced | — |
| service-worker-coherence | shipped | — |
| beta-pages | shipped | — |
| dev-panels-and-jargon | shipped-reduced | — |
| cpu-trade-market | shipped | — |
| context-diet | shipped-reduced | — |
| feedback-inbox | shipped | — |
| seo-clean-urls | shipped-reduced | — |
| founder-launch-gate | deferred | — |
