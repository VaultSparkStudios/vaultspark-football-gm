# Current State

## 2026-12-08 — Session 136 — Beta-readiness pass: Help page, safer community counts, truthful site

A whole-project audit produced 22 ranked items in docs/AUDIT_2026-12-08_SESSION136.json. Eleven shipped (two in full, nine reduced in scope), two were dropped because reading the code showed the premise was wrong, and nine are deferred. The 22-item plan was not completed in one session; the audit record states each item's outcome and what was left out.

Shipped: a Help page (saves, speed and display, shortcuts, accessibility, credits); fuller Terms and a children section in Privacy; a per-address daily ceiling on Gridiron Census updates; Gist ID validation before any request carries the player's token; an HTML-sink ratchet; a repaired release-note freshness check; clean canonical addresses; a persistent update notice; saved leagues first for returning players; a read-only feedback reader; and a status file cut from about 100 KB to 53 KB.

Exact application a232b7993b14b5be37acbd345c40f0bacc589ffe, artifact 95003f7963daa6e9c445e273ae86c46437dff3a3528d0516985451ffc862d3f0, is verified on independent staging (14/14) and production (10/10); the backend reports the same source with schema 4 ready. CI 11/11, Deploy Pages 14/14 jobs, Deploy Backend 7/7 jobs. The first candidate 8212218d failed CI (26 browser tests, one cause: a position-dependent selector) and was never promoted; a232b799 is the test-only fix on top of it. Health remains yellow and public-unlaunched: email delivery, founder approval and the lifecycle step are founder-run and unchanged.

Prior session narrative retained verbatim in context/archive/CURRENT_STATE_BEFORE_S136.md.
