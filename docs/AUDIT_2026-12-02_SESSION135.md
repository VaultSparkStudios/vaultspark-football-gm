# Audit — Franchise Architect: Football — Session 135

Public-safe live-code audit. The JSON sidecar is the sole source of truth.

## Profile and review lens

- Product: — —
- Rubric: —; staging: —
- Profile source: —
- Game-loop review: tightness 8 · progression 6 · session engagement 8 · retention 6
- Evidence caveat: Independent fresh game-loop review; judgments, no cohort/retention claim.

## Ranked implementation plan

| Rank | Tier | Category | Effort | Impact | Innovation | Priority | Item and concrete recipe |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | 🔥 | security | 6.0h | 8 | 4 | 10.7 | **bounded-raw-integrity** — Replace recursive traversal with a resumable explicit stack over the same raw object graph. Preserve root scope, finite-number detection, issue paths, cycles and hard per-pass/total ceilings. Invalid budgets must refuse. Tests cover corruption after an early pass, deep nesting, cycles, exact limits and exhausted total budget. The default one-shot API remains bounded; realism consumes bounded passes with a finite total ceiling. |
| 2 | 🔥 | observability-honesty | 9.0h | 9 | 5 | 13.0 | **checkpoint-raw-coverage** — Scan each completed raw season before checkpoint serialization, including warehouse. Carry contiguous per-season receipts into source/config-bound checkpoints, preserve fail/incomplete across resume, and explicitly mark legacy missing coverage incomplete. Validate receipt shape/sequence before restoration. Tests inject raw non-finite state lost by JSON and omitted warehouse data, resume with no further seasons, reject malformed coverage, and compare uninterrupted/resumed football and RNG results. Run a fresh continuous 24-season hosted diagnostic and retain its actual integrity/calibration findings. |

Combined priority: **23.7**.

## Premise verification and rejected phantom work

- No rejected candidates were recorded.

## Three recommended design moves

1. Replace recursive traversal with a resumable explicit stack over the same raw object graph. Preserve root scope, finite-number detection, issue paths, cycles and hard per-pass/total ceilings. Invalid budgets must refuse. Tests cover corruption after an early pass, deep nesting, cycles, exact limits and exhausted total budget. The default one-shot API remains bounded; realism consumes bounded passes with a finite total ceiling.
2. Scan each completed raw season before checkpoint serialization, including warehouse. Carry contiguous per-season receipts into source/config-bound checkpoints, preserve fail/incomplete across resume, and explicitly mark legacy missing coverage incomplete. Validate receipt shape/sequence before restoration. Tests inject raw non-finite state lost by JSON and omitted warehouse data, resume with no further seasons, reject malformed coverage, and compare uninterrupted/resumed football and RNG results. Run a fresh continuous 24-season hosted diagnostic and retain its actual integrity/calibration findings.

## Execution Log

| Item | Status | Evidence |
|---|---|---|
| bounded-raw-integrity | shipped | — |
| checkpoint-raw-coverage | shipped | — |
