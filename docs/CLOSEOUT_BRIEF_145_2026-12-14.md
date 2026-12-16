# Closeout Brief — Franchise Architect: Football — 145

Position-specific player evaluations lead with ratings and recorded production. New recruits and rosters use more varied fictional portraits. The full-body view stays available on demand and existing careers preserve their faces. A GM can compare two players, preview a lineup change, and find the actual result in Club Chronicle.

## First technical release

Staging, production Pages and the Community API served the first S145 build, `2c9f8ded`. CI 49264788776 passed all 11 required jobs. The build passed 339 responsive captures across desktop, tablet and phone. Staged median Largest Contentful Paint was 492 ms desktop and 480 ms phone width across seven runs per profile.

## Roster performance follow-through

Roster portraits now yield to keyboard and pointer actions, guarded simulation, and pending or open player dossiers. The cached roster resumes with the same rendered portraits.

Pages source 28fd6369 passed all 11 required CI jobs in run 49302415016 and 339 responsive captures in workflow 49303731697. Staging and production each passed 14 provenance checks. Community API source 2c9f8ded returned HTTP 200 with schema 5 ready.

Across five pairs per profile, dossier paint fell from 824 ms to 419 ms on desktop and from 780 ms to 388 ms at phone width versus the pre-audit build. Guarded week advance rose from 1,433 ms to 1,467 ms on desktop and from 1,472 ms to 1,485 ms at phone width. The 30-season save encoded to the same size on both builds. Across seven browser-timed pairs at phone width, median Resume click-to-ready was 1,132 ms before the audit and 1,141 ms on the final build. A separate seven-pair comparison against the first S145 release measured 1,132 ms and 1,131 ms. Field results remain unmeasured.

The exact Pages release copied 18 visible comparisons across two browser profiles, including two rival-club comparisons. The largest captured browser payload was 696 bytes. The desktop test captured the clipboard write in an isolated tab. The phone-width test forced clipboard denial and verified the selected fallback text. No copy made a network request or changed the lineup or game week. The 30 exact-source local rule cases preserved the same outcomes and token counts. Open-ended outside-model quality remains unmeasured. The fixed lineup task below recorded decision parity.

[Matched browser and release evidence](../reports/s145-roster-priority-release.json)

## Save recovery and first offseason

Exact staging verified the desktop worker and phone-width in-page runtime. In each fresh browser profile, a rejected checkpoint displayed a warning. Retry saved the applied week without advancing again, and reload restored it. An offline download included the active week and appearance recipes. A malformed import was rejected before the snapshot import ran, and the active career stayed open.

The browser advanced through the first season review to the retirements stage and reopened that exact state after reload.

## Scouting-card and roster repair

Downloaded scouting cards show the player silhouette and fictional club name. Four desktop and phone-width exports across dark and light themes matched the staged pixels in production. Roster player thumbnails now draw even when the browser repeatedly offers short idle slots, while foreground simulation and dossier work retain priority. The staged trade updated the club kit and preserved the face, body recipe and phone-width dossier after save export, import and reload.

Pages 3f517267 passed 11 required CI jobs, 339 responsive captures and 14 provenance checks on each Pages origin. The Community API independently returned HTTP 200 with schema 5 ready on 2c9f8ded. The staged homepage exceeded the 1.8-second lab target. A separate set of four paired phone-width navigations measured median Largest Contentful Paint of 4498 ms on staging and 3938 ms on the prior live build. Both origins served identical homepage bytes in all eight navigations. That earlier run missed the beta performance check.

Five matched browser pairs per profile. Median timings for the desktop worker were 419 to 420 ms for the dossier, 1456 to 1501 ms for a guarded week advance, and 10925 to 10948 ms for reopening the 30-season save. Median timings for the phone-width in-page runtime were 391 to 392 ms for the dossier, 1469 to 1457 ms for a guarded week advance, and 10825 to 11390 ms for reopening the 30-season save.

[Exact release evidence](../reports/s145-player-card-release.json)

## Outside-agent lineup benchmark

On the exact 30-case fictional lineup corpus, GPT-6.2 Sol selected the same starter or abstained for each full and compact pair. Both formats matched all recorded eligibility checks and cited ratings, and both preserved valid game-command outcomes. The compact side used 20,521 input tokens against 29,383, a 30.16% reduction with the same model and prompt. Input and output combined fell 28.88%. The fixed cl100k_base tokenizer measured 5,715 versus 14,643 tokens for the packet content. Normal game play runs its local Co-GM without hosted model calls.

[Paired model and game evidence](../reports/s145-compact-brief-model-comparison.json)

## Homepage transfer

The homepage embeds a full-size WebP of its current screenshot. The compressed HTML fell from 154,414 to 98,312 bytes in the like-for-like gzip measurement, a 36% reduction. Staging and production delivered fewer homepage bytes at desktop and phone widths and retained the original public JPEG URL. Pages 32befa2a passed all 11 required CI jobs, the 339-capture responsive run and 14 provenance checks on each Pages origin. The independent Community API returned HTTP 200 and reported schema 5 ready on 2c9f8ded.

In five paired local browser runs per viewport with homepage transfer limited to 100 KB/s, the desktop median largest paint was 3184 ms before and 2464 ms after. Median time to the setup-ready state was 3483 to 2773 ms on desktop and 3437 to 2746 ms at phone width. Phone-width largest paint measured 1560 and 1556 ms.

On staging, seven cold runs per profile measured median Largest Contentful Paint at 4468 ms on desktop and 4356 ms at phone width. That earlier run missed the homepage performance gate. Direct HTTP probes from the workstation measured median first-byte times of 2210 ms on staging and 1941 ms on the Pages alias serving the same bytes. Field results remain unmeasured.

[Homepage release evidence](../reports/s145-homepage-transfer-release.json)

## AI Advisor Brief and the cached roster

The Desk now calls the manual export AI Advisor Brief, and the Depth Chart explicitly offers a brief for an AI chat. Roster and Depth Chart observe cached player rows even when the result arrives offscreen. Portrait work starts when rows become visible and still yields to simulation and the player dossier.

Both local timing regressions failed before the repair and passed afterward. Both Pages origins passed the delayed-module check at desktop and phone widths. The resulting states were captured in both themes. The staged and live rival trades preserved face and body geometry, updated the kit and restored the same portrait after importing the save on a phone-width browser. Pages f0303fd7 passed all 11 required CI jobs, all 339 responsive checks and 14 provenance checks on each origin. The Community API reported schema 5 ready on 2c9f8ded.

Seven cold staging runs per profile measured median Largest Contentful Paint at 348 ms on desktop and 368 ms at phone width. Five repeat runs measured 368 and 288 ms. The prior production build served byte-identical homepage HTML and also passed at 308 and 392 ms in the same window. The current lab gate passed. The earlier slow window is documented, and field performance remains unmeasured.

Both exact builds reopened the same 30-season checkpoint at both widths. The desktop median named-load time was 12797 ms on the prior build and 12801 ms on the candidate. Desktop league startup was slower in the paired run (1982 to 2445 ms) and the short repeat (2485 to 3465 ms). None of the 20 repeat starts requested the watched portrait modules before Ready. The cause of the local timing difference remains unexplained.

[Exact release evidence](../reports/s145-ai-advisor-and-roster-release.json)

## 2026-12-15 — Session 145 — Player football histories and full depth

Player profiles now show stable fictional high-school and college paths, career totals and position records from the current league, and identifiable workout, recovery, offseason and occasional club updates. A club can use the existing offseason program slot for one eligible skill. The Team room shows position strengths and offers an All Positions depth chart with every roster player in one view.

Football histories use persistent player identities. Updates that reflect league records are labeled separately from fictional club notes. Club notes have no rating or eligibility effect. Skill training checks ownership at offseason progression and preserves the rating and potential ceilings. Recorded workouts are the only workout figures exposed on scoutable profiles.

In 36 balanced desktop starts the previous release encoded two checkpoints and the candidate encoded one every time. Median click-to-Ready times were 2809 ms on the previous build, 2531 ms on the candidate, and 2923.5 ms on the identical previous-build control. The candidate was faster in 11 of 12 matches against the previous build and 11 against the control. These are local timings. All 20 separate end-to-end trials reopened the same 30-season career. Median named-save loading improved from 22617 to 22176 ms on desktop and from 21663 to 20375 ms at phone width. Desktop league-start medians in this longer test moved from 4002 to 4517 ms, and phone-width medians moved from 3125 to 2329 ms.

The exact staged homepage passed its local lab gate with median Largest Contentful Paint of 456 ms on desktop and 416 ms on mobile. Field performance remains unmeasured. Pages bdbd0c9d passed all 11 required CI jobs, 339 responsive checks and 14 provenance checks on each origin. The Community API reported schema 5 ready on 2c9f8ded.

[Exact release evidence](../reports/s145-player-life-release.json)

## 2026-12-15 — Session 145 — Player birthplaces

The dossier Personal File now shows a seeded birthplace locality, region when available, and country for fictional players whose careers have a birth country. It keeps football upbringing separate and derives the location when the profile is opened.

The model uses 6,951 observations across all 50 U.S. states and Washington, D.C., and 228 in the other supported countries and territories. Supported jurisdictions without matched localities use a verified geographic fallback. The draw does not contribute to the football simulation or save size.

Pages 0fd87b64 passed 11 exact CI jobs, 339 responsive checks, and 14 provenance checks on both origins. Both themes at desktop and phone widths showed the same seeded locations. A career saved on the previous release showed the same birthplace after upgrading again. The Community API remained ready on schema 5.

In a balanced 36-start local benchmark, the previous build reached Ready in a median 2729.5 ms, the candidate in 2690 ms, and the identical previous-build control in 2801.5 ms. Every start encoded one checkpoint. The staged homepage passed the local lab gate with median Largest Contentful Paint of 440 ms on desktop and 432 ms on mobile. Field performance is unmeasured.

[Release evidence](../reports/s145-player-birthplace-release.json)

## 2026-12-15 — Session 145 — Beta rehearsals on the live build

In an isolated PostgreSQL 17.11 database running the deployed Community API storage code and intended grants, twelve real connections in two pools queued at the admission lock. Each cap race admitted one transfer and rejected eleven. The final totals were 64 files and 256 MiB of logical payload across separate cases. Duplicate upload, one-time collection, expiry replacement, and retry after the three-second lock timeout passed. Production database role and write acceptance remain open.

The current staged artifact generated the 96-player portrait study kit with 12 trials per mode. Automated checks exercised the phone face task and desktop frame task, including local result exports. The study has zero human participants.

In the 20 local browser runs, median named-save load was 15797 → 18899 ms on desktop and 13617 → 20122 ms at phone width. The identical previous-release artifact had measured 22176 ms and 20375 ms in the earlier comparison. The slowdown in this run remains unattributed. Guarded week advance took 2763 → 2319 ms and 2051 → 1687 ms, respectively. Named saves encoded to 11890515 → 11890511 bytes in the desktop fixture. Field performance remains unmeasured.

[Rehearsal evidence](../reports/s145-beta-rehearsal-evidence.json)

## 2026-12-15 — Session 145 — Hall of Fame and long-career load

The Hall of Fame counts the award archive once per candidate batch and reads title and club records directly from player seasons. It no longer builds full player timelines to display the ballot and gallery.

Twelve local named-save loads used three matched pairs per runtime. Desktop worker median load fell from 16.47 to 12.25 seconds, with a faster load in all three pairs. Phone-width in-page median load rose from 15.79 to 16.52 seconds, with a faster load in two of three pairs. The ballot and gallery data, recovery snapshot digest and stored save size matched in both profiles. Phone hardware, field timing and the broader no-regression threshold remain unverified.

The five-pair short-journey run measured phone-width warm-resume medians of 3147 and 7031 ms. A separate six-block run tested every order of the previous build, the candidate and an identical previous-build control. The corresponding warm-resume medians were 2919, 3066 and 2790 ms. Keep both observations in the performance record.

Pages cdb8fd0d passed all 11 exact CI jobs, all 339 responsive checks and 14 provenance checks on each origin. The browser-rendered Hall of Fame ballot and gallery showed the same content in both themes at desktop and phone widths on the baseline, staging and production. The staged homepage passed its lab gate at 1140 ms desktop and 1028 ms at phone width. The Community API reported HTTP 200 with schema 5 on 2c9f8ded.

The returning-career check reproduced an automatic Opening Contract on an established save without tutorial history. A separate local fix passed four browser tests. The follow-up also makes the Hall show starts and tracked pass blocking for offensive linemen, with the career line displayed once per card. Release of the follow-up is pending.

[Long-career release evidence](../reports/s145-long-career-release.json)

## 2026-12-15 — Session 145 — Player stories and full-roster evaluation

Fictional player backgrounds now include a position-specific high school moment and a college training detail. Recorded milestones show a player’s first appearances and starts, first established season and recorded position changes. Club notes can carry into season awards and the offseason. Roster and the grouped depth chart switch between common position grades and each player’s strengths. The full depth chart includes numeric rating bars. Returning saves skip the first-run opening prompt. The Hall gallery and download use the same position-specific career numbers. Short-screen controls and the share dialog stay reachable. The roster mentorship editor no longer widens the phone viewport.

Three seeded leagues generated 6,624 player biographies. Every biography was distinct within its league when school names were included. Excluding school names, distinct story combinations increased from 2,972 to 4,849 across those same three leagues. Existing biography fields and each player’s training skill matched the prior release. Matched desktop and phone Chromium checks covered light and dark themes, a 60-player roster in all 10 position groups, rating-bar values, two player profiles, and the mentorship controls. The Hall pass added a 720 × 450 viewport and verified pointer access and dialog focus. The same-browser rollback rehearsal reopened the candidate’s save on the prior release, advanced one week, and restored the save and portrait on the new release.

Staging and production both serve 3cd03e2f. Exact CI passed 11 jobs, the deployment workflow recorded 339 responsive checks, and each origin passed 14 provenance checks. The staged homepage’s median Largest Contentful Paint was 496 ms on desktop and 464 ms at phone width. The Community API remained ready on 2c9f8ded with schema 5.

[Player stories and roster release evidence](../reports/s145-player-story-workspaces-release.json)

## 2026-12-15 — Session 145 — Faster dossiers and readable awards

The dossier generates season and career table rows only for the selected player and reuses the same league-wide Approximate Value context for each season. The profile presents readable award names in the awards list, season table, team splits, biography and player updates. Saved and machine-readable records retain their existing award codes.

In a Chromium lab at phone width, four matched queries per build produced identical profile payloads. Median regular-season dossier response fell from 154.5 ms to 6 ms for the active quarterback. On the 30-season save, the retired lineman’s playoff view fell from 5,986 ms to 75.5 ms, and his all-games view fell from 3,801 ms to 62 ms. The expanded journeys measured league creation, roster and portrait paint, weekly advance, returning to the career and a 30-season named checkpoint. With three trials per build per viewport, median named checkpoint loads were 16.1 and 17.3 seconds on desktop and 16.1 and 16.9 seconds at phone width. The median change within matched pairs was -562 ms on desktop and 60 ms at phone width. The variation leaves the no-regression criterion open. Existing production analytics supplied a small pre-release game-entry baseline grouped by page and device. Physical-device journey coverage and a release-specific field comparison remain open.

Staging and production serve f70f88a1. Exact CI passed 11 jobs. The Pages deployment workflow captured 339 responsive states of the exact release artifact. Both origins passed 14 provenance checks. A save from the new build reopened in the previous build, advanced a week and loaded back into the new one. The Community API reported HTTP 200 and schema 5 on 2c9f8ded.

[Player dossier release evidence](../reports/s145-player-dossier-performance-release.json)

## 2026-12-15 — Session 145 — Saved career restore and draft receipts

The game keeps the existing validation and integrity checks when opening a stored save, backup or rewind point. It reuses the private parsed snapshot instead of copying it again. The Decision Archive and Season Epilogue show the draft round, original fictional club, and the club and player named in a recorded selection. The epilogue queries by the controlled club’s saved ID and lets a single decision fill the card width.

On a 30-season snapshot, five matched Node runs per path preserved the full restored hash and checkpoint stamp. The median migration and session rebuild went from 4,844 to 3,443 ms. Browser named-checkpoint medians were 13.0 and 12.2 seconds on desktop and 13.5 and 12.5 seconds at phone width in three matched trials per version. The new build was faster in 6 of six browser pairs. Median within-pair changes were -783 ms and -537 ms respectively. The small browser matrix leaves broader field performance and the beta no-regression gate open.

Staging and production serve bdb14bd5. Exact CI passed 11 jobs. The Pages workflow captured 339 responsive states of the releasable bundle. Both origins passed 14 provenance checks. The previous release reopened and advanced a new save, and the candidate restored the saved career and portrait. The Community API returned HTTP 200 and schema 5 on 2c9f8ded.

[Saved career and trade record release evidence](../reports/s145-named-load-and-draft-receipts-release.json)

## 2026-12-15 — Session 145 — Career stories, full depth and keyboard entry

Fictional profiles now show a featured high school accomplishment and connect college training to the player's optional offseason skill work. Their dated club notes distinguish human-interest fiction from recorded awards, workouts and recovery. The Depth Chart starts in All positions, with keyboard shortcuts that jump to each group. Both roster views can compare key position ratings, individual strengths and ability groups. Shared public navigation and the game have skip links. Quick View moves focus into the full workspace when it opens.

The exact early-access release passed 11 CI jobs and 339 responsive captures. Staging and production each passed 14 provenance checks and 106 browser keyboard and layout checkpoints. The previous release reopened the new save and the candidate restored its career and portrait. The Community API reported HTTP 200 and schema 5.

[Career, depth chart and keyboard release evidence](../reports/s145-career-depth-and-keyboard-release.json)

## 2026-12-15 — Session 145 — Desk return and public feature tour

The returning Desk prepares the Census notice, Advisor, and situational controls during its opening overlay. A 750 ms limit lets the Desk open when a panel stalls. Features, Media, and Updates now show the full depth chart and football backgrounds from the game.

Returning Desk layout shift ranged from 0.1052 to 0.1456 in the prior local build, 0 to 0.0036 on exact staging, and 0 to 0.0036 in production browser runs. In seven matched phone-width browser runs, the first Ready state had medians of 1802 ms and 1889 ms. The visible Desk with its panels in place had medians of 2149 ms and 1889 ms. Median roster display in a separate seven-pair run was 153 ms and 144 ms. The candidate passed 11 CI jobs and 339 responsive captures. Both origins passed 14 provenance checks and 106 scripted keyboard and layout checkpoints. The previous release reopened the new save, and the candidate restored it.

Current field and physical-device measurements remain insufficient for acceptance. Phone-width roster display had a 36 ms median paired increase on the preceding comparison and a smaller decrease for this candidate in the next comparison. Blinded portrait recognition, paired football playtests, support delivery and reply, and the production role check remain open alongside lifecycle approval.

[Returning Desk and public feature tour evidence](../reports/s145-return-layout-and-public-tour-release.json)

## 2026-12-15 — Session 145 — Phone Desk controls

The phone Desk puts Advance Week first. More opens the four-week run, season run, and Main Menu. The phone keeps Quick View within reach, expands the Inbox touch target, and shows the recent games ticker once scores exist. The weekly challenge remembers an accepted score when the panel refreshes while its confirmation is in flight.

At 390 pixels wide the opening full Desk header measured 230 px before and 134 px in production. At 320 pixels it went from 271 px to 164 px. The exact release passed 11 CI jobs, 341 responsive records, and 106 browser keyboard and layout checkpoints at each origin. A save made on the candidate reopened on the previous build and restored on the candidate.

Physical-device and current field performance, blinded portrait recognition, paired football playtests, support delivery and reply, and the production role check remain open alongside lifecycle approval.

[Phone header release evidence](../reports/s145-compact-phone-header-release.json)

## 2026-12-16 — Session 145 — Saved-career navigation

Opening a large saved career reuses the checked recovery reference when the browser cannot store a second encoded copy. The game still checks the original save when it opens.

In one matched phone-width browser comparison using the same 30-season career, the time from selecting the save to Ready went from 28.0 seconds on the previous live build to 23.1 seconds on staging. The first production run reached the game but exceeded the 60-second wait for Ready. Successful live checks took 51.3 and 20.9 seconds from the save menu to Ready. Staging and successful production checks each attempted one large checkpoint write before opening the same franchise. Exact CI passed 11 jobs, the Pages workflow verified 341 responsive records, and both origins passed 14 provenance checks.

[Saved-career release evidence](../reports/s145-saved-career-handoff-release.json)

## Remaining acceptance

Production database role verification, mailbox delivery and reply, a named support operator, blinded portrait recognition, paired Football GM playtests, and public-beta or launch authority remain open. The two verified roster fixes cover late data and late module completion. The earlier isolated live timeout was never tied to a specific cause. The wider desk redesign remains open.

[Ranked audit](AUDIT_2026-12-14.md)
