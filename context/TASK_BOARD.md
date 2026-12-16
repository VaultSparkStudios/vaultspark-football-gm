## S145 waves

- [x] Audit public destinations, guest entry, and all 14 game workspaces.
- [x] Produce a locally verified dossier, appearance and lineup candidate.
- [x] Compare two seeded lineups and retain the resulting snaps through archive pruning and save reload.
- [x] Verify the staged and live Pages source 28fd6369 and independently verify the Community API on 2c9f8ded.
- [x] Verify scouting-card downloads and roster portraits across both themes and widths on the staged and live Pages build 3f517267.
- [x] Reduce cold homepage transfer and verify the full-size screenshot on both Pages origins for 32befa2a.
- [x] Verify the 1.8-second hosted homepage lab gate in two runs on the exact staged release.
- [x] Fix cached roster thumbnails when either the roster response or the portrait renderer finishes offscreen. Verify trade and save reimport on both Pages origins.
- [x] Ship and verify football histories, position ratings, and the complete team depth chart on staging and production.
- [x] Verify the stored checkpoint can be reused at setup handoff and a save can round-trip through the previous release.
- [x] Verify geography-weighted fictional birthplaces in the Personal File without changing saved identity or eligibility.
- [x] Rehearse the exact Community API transfer limits with two local runtime pools and refresh the current staged portrait study kit.
- [x] Compare the 30-season Hall of Fame optimization with the previous release and verify identical recovery and gallery output.
- [x] Reuse the decoded save for named checkpoints, backups and rewind and verify a 30-season restore.
- [x] Verify richer player backgrounds, the full depth and rating views, and keyboard entry on both Pages origins.
- [x] Verify returning Desk stability and updated Features, Media, and Updates on both Pages origins.
- [x] Verify the compact phone Desk header, keyboard-operated More menu, and Quick View return on both Pages origins.
- [x] Reuse the large-save recovery reference during navigation and verify restoration on both Pages origins.
- [ ] Establish the phone-width and field performance acceptance with repeatable session evidence.
- [x] Ship and verify player histories, roster ratings, returning careers and position-specific Hall cards through exact release gates.
- [x] Use readable award names in archived player updates and verify faster player dossiers on staging and production.
- [ ] Monitor for recurrence of the isolated live rival-roster thumbnail timeout. Its original cause remains unverified.
- [ ] Verify the intended production role and supported routes after the scoped role change is authorized.
- [ ] Confirm support delivery and the named operator. Run the blinded portrait and paired Football GM tasks with authorized participants.
- [ ] Complete beta and launch admission after the required evidence and approval.
- [x] [SIL:145] Capture exact staged phone comparisons and deep links before production promotion.

## S144 waves

- [x] Audit the guest website and game journeys against Football GM and admit twelve outcomes.
- [x] Verify the scouting call, decision ledger, mobile workbench, long saves, rival market and dynasty lineage.
- [x] Verify Deadline Practice and Co-GM through exact production Pages.
- [x] Push the candidate and verify staging, production Pages and the exact Community API.

## Blocked

- [ ] [S144] Apply and read back the restricted production database role when authorized.
- [ ] [S144] Verify mailbox delivery, reply identity and live support operation.
- [ ] [S144] Run the paired Football GM trial and obtain the required beta and launch authority.

## Next

- [ ] [SIL:144] Run the full built responsive aggregate before dispatch whenever game markup or styles change.
- [x] [SIL:144] Show original and drafting clubs in traded-pick records and verify them in the Decision Archive and Season Epilogue.

## Human Action Required

- [ ] **Production database change** — Authorize the scoped role switch and Community API restart.
- [ ] **Support mailbox** — Confirm the support destination and authorize a delivery and reply test.
- [ ] **Public beta and launch** — Name the support operator and approve invitations and the applicable lifecycle action when ready.

## S143 waves

- [x] Wave 1 — Recover the prior write-back and run a fresh beta audit.
- [x] Wave 2 — Verify save transfer confirmation and daily-board score acknowledgement.
- [x] Wave 3 — Stage the exact candidate, push directly to main, and verify production Pages and backend.
- [x] Wave 4 — Reconcile and record acceptance, status, and release evidence.

## S143 follow-ups

- [ ] [SIL:143] Add a stable contact route and verify email delivery and reply identity before launch.
- [x] [SIL:143] Verify concurrent transfer admission at the exact file and logical byte limits on a disposable database.

## S142 recovery

- [x] Recover the S141 follow-up record for browser coverage, SQL grants and the quarterback rushing targets.
- [x] Verify the follow-up with hosted CI 48524590259 and the local community-store suite.
- [x] Deploy a current candidate through independent staging and production. Verified in S143.

## S141 Wave status

Session Intent: finish what remains of the 22-item plan, close out, push main, fully deploy.

- [x] Wave 1 — Calibration research, three levers, golden master v14, hosted 24-season run on main, result read.
- [x] Wave 2 — Save transfer by one-time code and the shared daily board, with schema version 5.
- [x] Wave 3 — Candidate 85572c72 through CI, staging, production and backend; release authority reconciled.
- [x] Wave 4 — Ordered write-back, audit log, closeout commit and push.

## S141 carried work — from docs/AUDIT_2026-12-08_SESSION136.json

- [x] [S140] Season and career tackle targets disagreed. Resolved in S141 with source rows; career tackles on target for DL, LB and DB.
- [ ] [S141] QB career rushing yards still out of range; the season and career rushing targets disagree (292 a season against 1,750 a career). Researched after closeout: an era difference (audit item 6, last log entry); next engine candidate sets the career rushing rows to the season rate times 118 games (2,027 yards, 20.8 touchdowns), labelled as derived.
- [ ] [S141] RB career games 19% high and receiving about 30% high after the second retirement rule.
- [x] [S141] Browser tests for the save-transfer panel and the daily board panel. Done after closeout: tests-ui/save-transfer.spec.js, tests-ui/daily-board.spec.js.
- [x] [S141] Extend ops/sql/community-least-privilege.sql with grants for pulse_daily, daily_scores and save_transfers. Done after closeout, with a guard test in test/community-store.test.js.
- [ ] [S141] A route test that depends on globalThis.fetch fails only in the one-process shard; consider a studio check for it.

## S140 Wave status

Session Intent: finish what remains of the 22-item plan, close out, push main, fully deploy.

- [x] Wave 1 — Reserve-back retirement floor, golden master v13, hosted 24-season run on main, result read.
- [x] Wave 2 — Candidate 31d573b4 through CI, staging, production and backend; release authority reconciled.
- [x] Wave 3 — Ordered write-back, audit log, closeout commit and push.

## S140 carried work — from docs/AUDIT_2026-12-08_SESSION136.json

- [x] [S139] RB career length. Reduced in S140: games 117 to 107 against 88. Remaining gap carried below.
- [ ] [S140] Season and career target tables disagree for RB receiving, defensive tackles and QB rushing. Obtain the source rows or a founder ruling before any further lever.
- [ ] [S140] RB career games still 22% high after the reserve-back rule; starters retire at a median age of 30.
- [ ] [S140] tests-ui/play-mode-smoke.spec.js failed once in CI on read ECONNRESET; watch for a repeat before treating it as a defect.

## S139 Wave status

Session Intent: finish what remains of the 22-item plan, close out, push main, fully deploy.

- [x] Wave 1 — Interception bounds, golden master v12, hosted 24-season run on main, result read.
- [x] Wave 2 — Items 9, 10, 19 re-checked and closed; status history archived.
- [x] Wave 3 — Candidate 90c6154f through CI, staging, production and backend; release authority reconciled.
- [x] Wave 4 — Ordered write-back, audit dispositions, closeout commit and push.

## S139 carried work — from docs/AUDIT_2026-12-08_SESSION136.json

- [x] [S138] Run the interception trial and land it only on evidence. Done in S139 on main; kept.
- [ ] [S139] RB career length: 7.96 seasons against 6.2. Tabulated from run 48257923697: usage by age is sound (100+ carry seasons peak at 25 and are rare after 30), but backs linger as reserves and retire at 31-33 rated 71-75 (134 of 147 leave by the retirement roll). A lever aimed at aging reserves (age 28+, 3 or fewer starts) would shorten careers without touching starters. It would not fix RB career receiving: that comes from starter seasons (5.69 a player at 2.54 catches a game against a career-implied 1.73), the same season-versus-career target disagreement as tackles. Not landed; needs its own before and after run.
- [ ] [S139] Defensive career tackles 22-30% low. Cause corrected after closeout by tabulating run 48257923697: scaling non-starter seasons would move careers by about 1% (LB 454 to 459). The season starter targets (DL 30, LB 64, DB 60 tackles) are below what the career targets imply per 17 games (47, 88, 70), and starters are rescaled to the season targets. The two profiles disagree; fixing it needs the starter-room source rows (src/data/pfrAdapter.js builds both profiles from them), which are not in the repo.
- [ ] [S139] Re-source the QB career rushing target from data in the season target's era.
- [ ] [S139] Print the season-end multipliers in the realism report, so an on-target season figure cannot hide a rescale.
- [ ] [S139] Make the push hook scan a new branch from its merge-base with main.
- [ ] [S139] Delete local branch trial/int-base.

## S138 Wave status

Session Intent: finish the reduced items of the 22-item plan, close out, push main, fully deploy.

- [x] Wave 1 — Streak derivation, truthful podium, sitemap and manifest, breakpoint scale, style attributes, full-season archive, golden master v11.
- [x] Wave 2 — Hosted 24-season baseline read; calibration mechanism recorded.
- [x] Wave 3 — Candidate d6df6dc4 through CI, staging, production and backend; release authority reconciled.
- [x] Wave 4 — Ordered write-back, audit dispositions, closeout commit and push.

## S138 carried work — from docs/AUDIT_2026-12-08_SESSION136.json

- [ ] [S138] Run the interception trial: push trial/int-base, dispatch Realism Sweep on it, compare with run 48185277576, land only if careers improve and scoring holds.
- [ ] [S138] Decide what the season realism gate should measure now that it is known to read the season-end rescale; report the multipliers beside it.
- [ ] [S138] Re-source the QB career rushing target so it agrees with the season target's era.
- [ ] [S138] Capture the four snapped breakpoints at their in-between widths.
- [ ] [S138] Shared daily board on the community service (new table, same abuse bounds as the Census).
- [ ] [S138] Find what keeps Chrome from activating a waiting service worker; the unregister fallback covers it meanwhile.
- [ ] [S138] Apply ops/sql/community-least-privilege.sql on the backend host.
- [ ] [S138] Answer two owed Ark requests (node ../vaultspark-studio-ops/scripts/ark.mjs inbox --project franchise-architect-football): "Stop deploying through GitHub Actions where another deploy path exists" (01K8A6N3B4AB07BFD27E283C69) and "Adopt CANON-057 security baseline" (01K7M0GRVA057334E9DCD2F0F3). Neither was accepted or declined in S138; both change how this repo deploys or what its workflows may do.
- [ ] [HUMAN] Read the Terms and Privacy wording; decide bot checks, default-on counter consent, monetization and whether saves may be stored server-side for a device transfer; verify email delivery; founder-go.

## S137 Wave status

Session Intent: implement the rest of the S136 plan, close out, push main, fully deploy.

- [x] Wave 1 — Start gates; daily league, agent-play server, news voice.
- [x] Wave 2 — Comparables, scout split, luck report, trade market measured, start-page disclosure, service worker, theme and motion fixes.
- [x] Wave 3 — Candidate 2754047c through CI, staging, production and backend; release authority reconciled.
- [x] Wave 4 — Ordered write-back, audit dispositions, closeout commit and push.

## S137 carried work — from docs/AUDIT_2026-12-08_SESSION136.json

- [ ] [S137] Career calibration (QB interceptions and rushing, defensive tackles, 85+ inflation) with a quiet-CPU 24-season window before and after.
- [ ] [S137] Shared daily board on the community service (new table, same abuse bounds as the Census).
- [ ] [S137] Breakpoint scale (16 distinct widths today) and tokens for game.html inline styles.
- [ ] [S137] Seeded voice for the press conference and the Advisor.
- [ ] [S137] Single-source the remaining repeated site copy into public/content/claims.json.
- [ ] [S137] Raise or page league.gameArchive so a season's week 1 box scores survive the playoffs.
- [ ] [S137] Find what keeps Chrome from activating a waiting service worker; the unregister fallback covers it meanwhile.
- [ ] [S137] Apply ops/sql/community-least-privilege.sql on the backend host.
- [ ] [S137] Studio capacity scheduler (Ark capacity-signal 01K9BU2AP96F72E191E80F9F4D, due 2026-12-15): wrap the full test command with `node ../vaultspark-studio-ops/scripts/capacity.mjs run --kind suite -- <command>` and check with `check-capacity-adoption.mjs --project . --json`. Not adopted in S137.
- [ ] [HUMAN] Read the Terms and Privacy wording; decide bot checks, default-on counter consent, monetization and whether saves may be stored server-side for a device transfer; verify email delivery; founder-go.

## S136 Wave status

Session Intent: whole-project audit, implement the 22-item plan in order, close out, push main, fully deploy.

- [x] Wave 1 — Start gates, three read-only audits, 22-item ranked audit record, premises 22/22 recorded before edits.
- [x] Wave 2 — Eleven items implemented with focused tests and negative controls; two items dropped on corrected premises.
- [x] Wave 3 — Candidate 8212218d failed CI on one selector cause; a232b799 passed CI 11/11, staging 14/14, production 10/10, backend source match, release authority verified, doctor 0.
- [x] Wave 4 — Ordered write-back, audit dispositions, visual review, closeout commit and push.

## S136 carried work — from docs/AUDIT_2026-12-08_SESSION136.json

- [ ] [S136] Single-source the Census, early-access and feedback copy into public/content/claims.json.
- [ ] [S136] Collapse the landing page's start paths to one primary start; remove the duplicate picker and sharing prompt.
- [ ] [S136] Tokenless device transfer (short-lived code) beside file export.
- [ ] [S136] Service worker: do not take over open sessions mid-release; needs browser evidence.
- [ ] [S136] Apply ops/sql/community-least-privilege.sql on the backend host.
- [ ] [S136] Career calibration (QB interceptions and rushing, defensive tackles, 85+ inflation) with a quiet-CPU 24-season window.
- [ ] [S136] Daily challenge and shared boards; rival memory, season counterfactual, scout-disagreement map.
- [ ] [S136] Player card depth; visual system pass; deterministic voice layer; agent-play protocol; livelier CPU trade market.
- [ ] [S136] Rename the first-weeks check-in title and its Clarity/Agency/Pace labels.
- [ ] [SIL:136] Raise the 15-second spawn limit in test/responsive-evidence-shards.test.js or make it load-independent.
- [ ] [SIL:136] Add a returning-player landing state to the responsive evidence captures.
- [ ] [HUMAN] Read the new Terms and Privacy wording; decide bot checks, default-on counter consent and monetization; verify email delivery; founder-go.

## S135 Wave status

- [x] Wave 1 — Fresh startup and admitted nine-axis audit, two verified pre-edit premises.
- [x] Wave 2 — Both selected L2 implementations verified, independent review fixes resolved, complete24-season original raw receipts and checkpoint lineage accepted.
- [x] Wave 3 — Exact technical release,24original raw seasons, final487/487/doctor0/reviewPASS, containing main push/readback and signed Ark delivery verified. Final receipt-only publication/readback guards native completion.

## S135 future follow-ups — unselected

- [ ] [SIL:135] Serialize build output mutation against Studio checks that read static artifacts; preserve the observed transient preload failure as a regression premise.
- [ ] [SIL:135] Establish an owner-approved first-party CI evidence trust path with immutable digests, safe extraction and scoped authorization, reducing repeated archive exception friction.

<!-- ledger-roll:pointer -->
---

Older entries are retained verbatim in `context/archive/TASK_BOARD.archive.md`. Nothing is summarised or removed on the way; the live file holds the working set only (newest 10 entries), so a reader does not pay for the whole project's history to learn what is true this week.
