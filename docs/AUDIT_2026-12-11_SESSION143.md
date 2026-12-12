# Audit — Franchise Architect: Football — Session 143

Public-safe live-code audit. The JSON sidecar is the sole source of truth.

## Profile and review lens

- Product: public-unlaunched game
- Rubric: product; staging: independent Cloudflare Pages
- Profile source: project status and repo workflow
- Game-loop review: tightness 8 · progression 8 · session engagement 7 · retention 7 · soul fidelity 8 · overall 7.6
- Evidence caveat: Engineering judgment from live game paths and browser specs. Current playtest and player-retention evidence unavailable.

## Ranked implementation plan

| Rank | Tier | Category | Effort | Impact | Innovation | Priority | Item and concrete recipe |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | 🔥 | gamification-immersion | 2.5h | 8 | 5 | 92.2 | **report-daily-score-receipt** — Read the submission acknowledgement and show the saved best separately from the local run. Retain rejection feedback while showing a readable board and drop inferred private placement. |
| 2 | 🔥 | features-depth | 2.0h | 9 | 4 | 27.0 | **confirm-save-transfer** — Ask for confirmation before making the one-time request. Keep the code and active league on cancel and serialize transfer controls. |

Combined priority: **119.2**.

## Premise verification and rejected phantom work

- Rejected/deferred “import-validator”: Transfer already calls /api/snapshot/inspect.
- Rejected/deferred “direct-import-ui”: gameFlow.js switches immediately after inspection.
- Rejected/deferred “transfer-browser-test”: tests-ui/save-transfer.spec.js opens the panel and round-trips the save.
- Rejected/deferred “daily-mobile-entry”: The setup button and Settings panel already expose it.
- Rejected/deferred “shared-daily-loop”: Existing daily routes and panel already provide it.
- Rejected/deferred “client-place”: dailyBoardPlace finds the first matching score.
- Rejected/deferred “co-gm-model”: The briefing export has its own schema.
- Rejected/deferred “daily-model-judge”: The shared deterministic score contract handles the result.
- Rejected/deferred “add-transfer-encryption”: The client seals compressed data before sending.
- Rejected/deferred “atomic-collection”: The store uses delete-returning.
- Rejected/deferred “defer-transfer-module”: app.js imports it inside the transfer-button handler.
- Rejected/deferred “defer-daily-module”: weeklyChallengePanel.js imports it on demand.
- Rejected/deferred “remove-model-cost”: The challenge score is local deterministic logic.
- Rejected/deferred “server-crypto-worker”: Browser Web Crypto and streams already provide the operations.
- Rejected/deferred “add-manifest”: Both Pages origins already expose deploy-manifest.json.
- Rejected/deferred “callsign-identification”: The generated vocabulary admits collisions and omits participant IDs.
- Rejected/deferred “extend-grants”: fc72e3f2 adds grants and statement coverage.
- Rejected/deferred “calibration-from-one-run”: S141 audit item 6 documents incompatible era data.

## Three recommended design moves

1. Read the submission acknowledgement and show the saved best separately from the local run. Retain rejection feedback while showing a readable board and drop inferred private placement.
2. Ask for confirmation before making the one-time request. Keep the code and active league on cancel and serialize transfer controls.

## Execution Log

| Item | Status | Evidence |
|---|---|---|
| report-daily-score-receipt | shipped | — |
| confirm-save-transfer | shipped | — |
