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

## S134 Wave status

Session Intent: fresh full arc; audit beta reliability, implement the six selected outcomes, verify staging and production, then close out and push main. Native goal association is retained in the ignored arc binding.

- [x] Wave 1: recover S133 record at a3f46670; start and bind S134; fresh six-outcome audit and candidate admission, premises 6/6 before edits.
- [x] Wave 2: code/browser acceptance for the six selected implementations, current Studio484/484, focused browser20/20 and required candidate CI11/11. Five final audit outcomes are shipped; the continuous24 outcome remains pending its terminal sample.
- [x] Wave 3: exact candidate CI11/11, continuous24/24 sample, independent staging14/14, frontend/API production deployment and14/14 readback,272 inspected images and hosted performance verified. Calibration/numeric findings remain separate future work.
- [x] Wave 4: ordered write-back, six shipped dispositions, memory/intelligence, reviewed visuals, doctor0, current Studio487/487, staged security, independent review, containing main push/readback and signed Ark delivery verified. Final receipt publication is separately read back before native completion.


## S134 future follow-ups — unselected

- [ ] [SIL:134] Capture harness reliability: establish paint readiness for long media galleries and use ordinary modal viewport/scroll frames for oversized mobile epilogues. Current evidence was corrected with reviewed retakes/supplements.
- [x] [S135 resolved] Original raw numeric coverage retained before every checkpoint for a fresh complete24-season sample; bounded resumable passes include warehouse and preserve legacy gaps/failures. S134 original missing data was never reconstructed.
- [ ] [SIL:134] Evaluate quarterback career calibration from the24-season report: interceptions54.53 versus90 target and rushing yards2420.26 versus1750; preserve measured watch/out-of-range results before choosing changes.

## S133 Wave status

Session Intent: /start, audit, implement the plan in efficiency order, close out, push to main and deploy.

- [x] Phase 0: verify and release the cut-off 2026-11-22 tree; the edge policy admits the Turnstile origin by default.
- [x] Phase 1: Gridiron Census (default-on, ID-free, opt-out; schema 4); report:visits landing-to-game ratio; agents.json and llms.txt.
- [x] Phase 2: Frame Matters, RAS / Speed Score / catch radius, combine fixes, body programmes (golden master s133-v8).
- [x] Phase 3 (reduced): club-coloured uniforms with pads on portraits.
- [x] Phase 4 (reduced): four pages folded with 301s, footer 19 → 13, landing Census panel and tagline, stale copy.
- [x] Phase 5 (reduced): drive chart, four franchise scenarios.
- [x] Released at c7c7c44c: CI 11/11, staging 14/14 and 10/10, production 10/10, API schema 4, performance, visual review (owner-approved) and release authority.
- [x] Second wave released at a8b46bb3: aging by frame (golden master s133-v9), game kit with helmet and 3D club colour, steal-or-bust draft stories, a GM legacy across saves, archetype scenario codes, animated field strip, screenshot feature cards, Gridiron Census title, trimmed landing footer. CI green, staging 14/14 and 10/10, production 10/10, API schema 4, performance, visual review (owner-approved), authority reconciled, doctor 0 failing.
- [x] Third wave released at 14b50e4d: player-card image, About & Press merge (10-link footer), saves and backups hidden for new visitors with a named Continue button, Census scenario board, public stylesheet subset (45 of 178 KB). CI green, staging 14/14 and 10/10, production 10/10, API pulse live, performance, visual review (owner-approved), authority reconciled, doctor 0 failing.
- [x] Final S133 release at aa2eaffc: measurables glossary (Guides, agents.json, llms.txt, tested against the engine) and the third-wave review fixes (card accent contrast for all clubs, text fit, backups visible, recovery panels on setup failure, Census copy). CI green, staging 14/14 and 10/10, production 10/10, live CSP admits Turnstile, performance, visual review (owner-approved), authority reconciled, doctor 0 failing.
- [x] Follow-up S133 release at f58cb3af: press and contact folded into About & Press (old URLs 301), detailed sharing offered before setup as an unticked box, mid-career opt-in test, injuries by frame measured. CI green, staging 10/10, production 10/10, performance, visual review (owner-approved), authority reconciled, doctor 0 failing.
- [x] Per-screen split of the game stylesheet declined by the studio owner (2026-11-29): the public 45 KB subset stays; the largest screen-only block is 2.4 KB and a lazy split can reorder the cascade.
- [ ] Founder: on-domain email round trip (Zoho project-email-round-trip receipt), then the F3 and S1 lifecycle steps (S1 needs --founder-go).
- [x] Public pages load a stylesheet subset; the game keeps the full sheet (boot JS unchanged at 649,989 of 650,000 bytes).
- [x] The acceleration spec accepts either the reset state or the first speed-building frame.
- [x] [S134 superseded] Budget-only long-run strategy replaced by source-bound continuous checkpoints. Current manual execution of the scheduled workflow contract completed24/24; a cron trigger itself is not claimed observed.
- [ ] [S133 carried] Read the first Census totals and npm run report:visits before deciding on landing changes; check the EU consent position for default-on counters before launch.

## S132 Wave status

Session Intent: audit toward public beta, implement the plan in efficiency order, close out, push to main and deploy.

- [x] Wave 0: startup, canon sync, audit sidecar with 20 ranked items and verified premises.
- [x] Wave 1: one copy per mount in the build; site matches the shipped game.
- [x] Wave 2: minified scripts and styles with an engine parity check (bundling and hashed chunks not done).
- [x] Wave 3: in-game feedback form, opt-in error reports, first-steps milestones with a consent prompt.
- [x] Wave 4: Guides, How It Compares and Screenshots pages; grouped footer; breadcrumb and FAQ structured data.
- [x] Wave 5: faster first week; highlights offered on the week result.
- [x] Wave 6: owner can fire the general manager, job market, Sandbox-only club switching; rival clubs draft through scouting fog (golden master s132-v5).
- [x] Independent review: six defects found and fixed (three ways around the career rules, a crash path, an error-scrub gap, collapsed background-task reports).
- [x] Released at 7f389bdd — hosted CI 7/7 (run 44300045275), staging 14/14 and 10/10, production promotion run 44301777428 10/10, API run 44301772817 ready, performance and release authority verified.
- [x] [S132 follow-up] Guides, How It Compares and Screenshots added to the public capture inventory.
- [ ] [S132 follow-up] The setup form starts from the active league's settings, so a Sandbox league carries into the next new league; decide whether that is intended.
- [x] [S132 second release] GM Profile tab (career, trophies, share cards, save health); Settings split.
- [x] [S132 second release] Weekly challenge with a goal, a score and a shared board (community schema 3).
- [x] [S132 second release] Desk in four groups, game-plan dials (golden master s132-v6), plain football wording.
- [x] [S132 second release] Bundled fonts, retaken screenshots, per-page share images.
- [x] [S132 second release] Staging noindex, import size cap, escape helpers, IPv6 /64 limits, retention timer. Least-privilege database role prepared in ops/sql, not applied.
- [x] [S132 second release] Browser gates as four shards in CI and promotion.
- [x] Second release at 75829192 — hosted CI 11/11 (run 44681573534), staging 14/14 and 10/10, production promotion run 44682173048 10/10, API run 44682169583 ready on schema 3, performance and release authority verified.
- [ ] [S132 follow-up] Apply the least-privilege database role once migrations run as the owner role instead of at service start.
- [x] [S134 resolved] Cloud saves use64MiB source and10MB stored limits with compression, bounded truncated/raw recovery and local-export fallback; focused and hosted round trips verified.
- [ ] [S132 follow-up] Canvas share cards still name Bahnschrift; the dev server serves no font files (the built site does).
- [ ] [S132 follow-up] Move the screenshot and share-image capture scripts into the repo; they were run from a scratch folder.
- [ ] [S132 follow-up] Trade screenshots show a one-for-one swap scored 0 / 100 beside the old "B, even trade" card. The card now follows the score; retake the four trade images with a fair deal, and check whether a 47-point value gap should score 0.
- [ ] [S132 follow-up] One 14-3 season reached GM Legacy 92 "Immortal" in one capture run and 30 in another; measure the legacy score over many first seasons.
- [ ] [S132 follow-up] First Season Contract rows run the label into its detail with no space; the default club differs on every new league; the identity screenshot is mostly footer.
- [ ] [S132 follow-up] The capture script waits 120 s for the one-year realism check, which took about 115 s locally and timed out five times; give the wait room (and print the stack on failure) or find why one simulated year takes that long.
- [ ] [S132 follow-up] The opening checklist still says "Earn the first receipt" (src/runtime/GameSession.js); rewording it changes the golden baseline.
- [ ] [S132 follow-up] Read the weekly challenge board after a week of real posts; the five-browser threshold and the step of five are untested against real traffic.
- [ ] [S132 carried] Career limits: owner mode off, a permanent move to Sandbox and a rewind all avoid dismissal; a difficulty change resets owner patience. Decide which are intended.
- [ ] [S132 carried] Draft follow-ups: projected round reveals true potential order; scouting accuracy is permanent per club; rival GM personas may be identical across leagues (unconfirmed); check champion concentration over 30 seasons.
- [ ] [S132 carried] Launch hold: email-delivery check and founder approval packet (founder-run).
- [ ] [SIL:132] Run a new browser spec before reporting it; three GM-career tests had never passed.
- [ ] [SIL:132] Any test or fixture that patches shipped script text must match minified output.

## S131 Wave status

Session Intent: /arc, then the authorized direct main push and full staging and production deployment.

- [x] Wave 1: S131 startup and fresh nine-axis audit (docs/AUDIT_2026-11-13_SESSION131.json); premise gate 4 verified, 0 contradicted; plan admission ok.
- [x] Wave 2: injury-clock-truth — recovery ticks after the week's games; labelled injuries cost that many team games; negative control red on the old engine.
- [x] Wave 3: questionable-status-visible — shared injuryStatus label on roster, depth chart and dossier; browser spec 4/4 desktop+mobile, dark+light.
- [x] Wave 4: released at 0c6fa04c — hosted CI 7/7, staging 14/14, production promotion 327/327 responsive, API ready, release authority verified; reports/s131-release-acceptance.json.
- [x] Wave 5: closeout write-back, SIL, commit and push.
- [x] Wave 6: final release of the closeout commit 86291dc4 — CI 7/7 (attempt 2), staging and production 10/10, promotion run 44030178849, API run 44030182664 ready, release authority verified, doctor 0 blocking (finalRelease in the acceptance report).
- [ ] [S131 follow-up] Flaky browser gate: tests-ui/player-acceleration-study.spec.js failed CI 44013420568 attempt 1 — after reduced motion was emulated, the movement caption kept animating for 10s instead of resetting to "Ready (0%)". Find why the loop in public/lib/playerMotion.js mountPlayerMovement survives the reduced-motion change (a remounted dossier is one candidate) and fix the cause, not the wait.
- [ ] [S131 follow-up] Postseason medical clock (src/domain/postseasonMedicalClock.js) still ticks before each playoff game; align it with the regular-season order and test it against box-score game-day rosters.
- [ ] [S131 follow-up] Questionable game-day odds (audit L3 rung): a Questionable tag currently never costs a game; decide whether it should carry a measured chance to sit.
- [ ] [S131 note] An elevated player's last injured week now earns an elevation-injury-continuation pension game (first ledger entry in the play-4113-CHI golden scenario); confirm the pay rule intends this.
- [ ] [SIL:131] Assign a new test file to a shard in the same edit that creates it; shard-coverage only caught it in the full suite.
- [ ] [SIL:131] The startup canon sync drops gitignored scripts/run-tests.mjs and scripts/check-last-session-summary.mjs into this repo, which redden two studio gates locally; remove them before the suite (or fix the sync's exclusions in studio-ops).
- [ ] Unselected S131 candidates: axe accessibility tests, minifying shipped modules, a faster first week, community API fog hardening.

## S130 Wave status

Session Intent: Complete five selected improvements, their authorized technical release and full closing records.

- [x] Wave 0: S129 recovery published and read back at c5290c3d; scoped Studio 398/398, application hosted CI 7/7 and frontend provenance are separate evidence.
- [x] Wave 1: Full S130 startup and native goal binding; canon reconciliation, offline conformance, adoption, radar, credentials discovery and validated startup brief. Beacon unconfigured; owner propagation exclusions remain unverified.
- [x] Wave 2: Fresh nine-axis audit, readiness matrix, five strict premises, pre-implementation timing and fixture/real admission verified.
- [x] Wave 3: All five selected S130 improvements and the complete 327-record responsive inventory are verified; reports/s130-c4-release-acceptance.json.
- [x] S130 — Coaching boot headroom: defer staff-management rendering until needed; preserve club authority, retry and failure recovery.
- [x] S130 — Community participation: failed consent persistence keeps sharing off; pending deletion remains off and retry-first.
- [x] S130 — Player availability: show simultaneous suspension, reserve, roster and medical facts without inventing eligibility.
- [x] S130 — Co-GM exports: visible failure, truthful clipboard download fallback, valid retry and temporary download cleanup.
- [x] S130 — Responsive capture inventory: source-bound mobile/tablet/desktop evidence in dark/light, complete coverage and omission guards.
- [x] Closing records: accepted technical evidence and ordered records are prepared; their containing commit must pass final checks and remote readback.

# Task Board — Franchise Architect: Football

<!-- ledger-roll:pointer -->
---

Older entries are retained verbatim in `context/archive/TASK_BOARD.archive.md`. Nothing is summarised or removed on the way; the live file holds the working set only (newest 10 entries), so a reader does not pay for the whole project's history to learn what is true this week.
