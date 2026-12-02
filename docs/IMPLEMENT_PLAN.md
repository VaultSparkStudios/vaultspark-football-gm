<!-- Session 135 · source: docs/AUDIT_2026-12-02_SESSION135.json -->
# S135 Implementation Plan

Stage FORGE/FB from local project status, yellow, beta hardening. Select both outcomes at L2.

1. **bounded-raw-integrity** — security, privacy, data integrity and abuse controls. Replace recursive traversal with a resumable explicit stack over the same raw object graph. Preserve root scope, finite-number detection, issue paths, cycles and hard per-pass/total ceilings. Invalid budgets must refuse. Tests cover corruption after an early pass, deep nesting, cycles, exact limits and exhausted total budget. The default one-shot API remains bounded; realism consumes bounded passes with a finite total ceiling.

2. **checkpoint-raw-coverage** — observability and actionable analytics. Scan each completed raw season before checkpoint serialization, including warehouse. Carry contiguous per-season receipts into source/config-bound checkpoints, preserve fail/incomplete across resume, and explicitly mark legacy missing coverage incomplete. Validate receipt shape/sequence before restoration. Tests inject raw non-finite state lost by JSON and omitted warehouse data, resume with no further seasons, reject malformed coverage, and compare uninterrupted/resumed football and RNG results. Run a fresh continuous 24-season hosted diagnostic and retain its actual integrity/calibration findings.

Wave 1: startup and fresh audit. Wave 2: both implementations and independent review. Wave 3: exact staging/production release and ordered closeout. Stop after both outcomes and release/closeout proof.
