Overall status: S143 accepted both selected beta fixes. Staging and production verified at 2d86a22e/f1f97ccd. The backend is ready on the same source. Launch hold stands.
Last reviewed: 2026-12-12

Overall status: S142 recovery verified fc72e3f2 test and grant coverage. Production role application remains unverified. Doctor found live 85572c72 behind current head.
Last reviewed: 2026-12-11

Overall status: S141 plan at 15 full, 4 reduced, 2 dropped, 1 deferred; released at 85572c72/c685540f on staging, production and backend. docs/AUDIT_2026-12-08_SESSION136.json.
Last reviewed: 2026-12-10

<!-- Earlier summaries and entries below are retained verbatim as history. -->

Overall status: S140 plan at 13 full, 6 reduced, 2 dropped on corrected premises, 1 deferred; released at 31d573b4/3e9d0c1b on staging, production and backend. docs/AUDIT_2026-12-08_SESSION136.json.
Last reviewed: 2026-12-09

<!-- Earlier summaries and entries below are retained verbatim as history. -->

Overall status: S139 plan at 13 full, 6 reduced, 2 dropped on corrected premises, 1 deferred; released at 90c6154f/d4bddd30 on staging, production and backend. docs/AUDIT_2026-12-08_SESSION136.json.
Last reviewed: 2026-12-09

<!-- Earlier summaries and entries below are retained verbatim as history. -->

Overall status: S138 plan at 10 full, 8 reduced, 2 dropped on corrected premises, 2 deferred; released at d6df6dc4/15ef4b88 on staging, production and backend. docs/AUDIT_2026-12-08_SESSION136.json.
Last reviewed: 2026-12-09

<!-- Earlier summaries and entries below are retained verbatim as history. -->

Overall status: S137 plan at 5 full, 13 reduced, 2 dropped on corrected premises, 2 deferred; released at 2754047c/3d2e19b5 on staging, production and backend. docs/AUDIT_2026-12-08_SESSION136.json.
Last reviewed: 2026-12-08

<!-- Earlier summaries and entries below are retained verbatim as history. -->

Overall status: S136 eleven of 22 audit items released at a232/9500 on staging, production and backend; nine deferred, two dropped on corrected premises. docs/AUDIT_2026-12-08_SESSION136.json.
Last reviewed: 2026-12-08

<!-- Earlier summaries and entries below are retained verbatim as history. -->

Overall status: S135 two L2 outcomes and exact715/e303 technical release verified, with complete original24-season raw numeric coverage; actual calibration findings retained. reports/s135-release-acceptance.json and reports/s135-realism-acceptance.json.
Last reviewed: 2026-12-02

<!-- Earlier summaries and entries below are retained verbatim as history. -->

Overall status: S134 exact technical release verified; actual24-season report retained with calibration/numeric gaps. See reports/s134-release-acceptance.json and reports/s134-realism-acceptance.json.
Last reviewed: 2026-12-02

<!-- Earlier summary and entries below are retained verbatim as history. -->

<!-- truth-audit-version: 1.1 -->
# Truth Audit

Overall status: S133 audit outcomes (16 of 16 shipped), the independent-review fixes, the second and third waves, the measurables glossary and the third-wave review fixes, and the matching frontend/API release are verified at aa2eaffc; the About & Press fold, the pre-setup sharing offer and the injury-by-frame measurement are verified at f58cb3af. Census uptake, player response, launch and adoption outcomes remain unmeasured.
Last reviewed: 2026-11-24
Public-safe summary only. Sensitive verification notes are maintained privately.

## 2026-11-18 — Session 132 — Committed, release recorded separately

Claims are bound to evidence. The draft tables are engine measurements on three seeds with a declared population (all picks by the 31 non-user clubs, rounds 1 to 7, ten classes), taken on clean before and after snapshots, not player measurements. Build sizes are local build output. Shard results are local: studio, core 786/786, runtime 1260/1260; the sim-contract shard timed out after 185 passes and one expected baseline difference and is not claimed as complete. Browser evidence covers the edited and affected specs, not the whole suite. Seven audit items are deferred and say so in the sidecar. Known limits of the career rules and the feedback limits are listed on the task board. Nothing in this paragraph claims a release; the release is recorded in the current state after staging, production and API readback at 7f389bdd.

## 2026-11-19 — Session 132, second release — Committed, release recorded separately

Claims are bound to evidence. The game-plan figures are engine measurements (7,440 games per dial position, declared population: all regular-season games of the measured leagues), not player measurements. Shard results are local: studio, core 811/811, runtime 1309/1309. Browser evidence covers the edited and affected specs (139 tests; one timed out on an idle host and passed on rerun) and four new specs, not the whole suite; the four-shard hosted gate had not run when this was written. The challenge board has never held a real score. The font packages passed a hand review after the trust gate returned REVIEW. The least-privilege database role is prepared and not applied. Email delivery, founder approval and lifecycle authority remain open; no launch is claimed.

## 2026-11-24 — Session 133 — Release c7c7c44c

Exact source c7c7c44caa599b53b3b84c1275ad3388ab63ae21 and artifact 0afc91a32a8aae121106ff7fbab60e8be961c3edea82e0848a8ebe175ae4c81c bind this technical release: CI 11/11 (run 45314156854), staging 14/14 and 10/10, production 10/10 (promotion run 45318900270, one browser shard passed on rerun), API run 45318732766 on schema 4 (deploy-server passed on rerun after the shared host's admission lock), hosted performance verified, visual receipt 214 captures with 0 blocking. The visual review was performed by the session agent and recorded with the studio owner's explicit in-session approval; the agent's own attestation was refused by the tool policy first. The responsive capture used an uncommitted longer wait. The player dossier is not among the captured surfaces. Census totals, conversion and player outcomes are unmeasured.

Final release after the independent review: source 2cc74c1f2f136705b442037b8479002382d403e5, artifact ab0d4d2b. Hosted CI 11/11 (run 45339291489); staging 14/14 and 10/10; production promotion run 45379522110 with 10/10 provenance; API run 45379516023 on schema 4; hosted performance verified; visual receipt 214 captures reviewed again (none byte-identical to the c7c7c44c set; owner-approved), 0 blocking; release and staging authority reconciled; doctor 0 failing. The review found four defects (the Census off switch failed when the browser refused storage; a body programme could move weight and ratings more than stated; bulk/lean alternation was a free ratchet; a null measurement scored as zero), all fixed with tests.

Second wave released at a8b46bb36fe7204c650deac54f8516edd2236fde, artifact 1f4f280f: heavy veterans lose a step before strength (golden master s133-v9); the full-body view wears the club's game kit with a helmet and the 3D body wears the club colour; steal-or-bust draft retrospectives in the news after three seasons; a GM legacy that adds up every franchise run in this browser; scenario codes that carry the frame archetype; an animated field strip, a screenshot on every feature card, the Gridiron Census title on the stats page and a landing footer without redirected pages. Audit now 10 shipped, 5 shipped reduced, 1 deferred (the stylesheet split). Hosted CI green (run 45528972070; the first push failed the isolated body-batching spec because the 3D module imported app state, fixed at a8b46bb3); staging 14/14 and 10/10; API run 45693904176 on schema 4; production promotion run 45705176918 with 10/10 provenance; hosted performance verified; visual receipt 214 captures reviewed again (78 byte-identical to the 4c737c9a set; owner-approved), 0 blocking; release and staging authority reconciled; doctor 0 failing. The player dossier remains outside the captured surfaces; the GM legacy and draft retrospectives are covered by unit tests, not by a played multi-season session.

Third wave released at 14b50e4d6d927d8b01c782086e5998c089326599, artifact d5762294: a downloadable player card (1200x630 PNG with the dossier silhouette, frame, RAS, Speed Score, catch radius and body measurements); About, Press, Media and Contact merged into one About & Press page with a 10-link footer; saved leagues and backups hidden on the landing page for a browser with no saves, and a Continue button that names the club, year and week; a per-scenario board on the Census page (jobs taken, titles, title rate shown from 20 starts) fed by eight new ID-free counters; public pages load a 45 KB subset of the 178 KB stylesheet while the game keeps the full sheet; the acceleration spec no longer depends on a one-frame state; the scheduled Realism Sweep job budget raised to 150 minutes. Audit now 16 of 16 shipped. Hosted CI green (run 45731087407); staging 14/14 and 10/10; API run 46061399009 with GET /community/v1/pulse returning the scenario counters; production promotion run 46066494829 with 10/10 provenance; hosted performance verified; visual receipt 214 captures reviewed again (owner-approved), 0 blocking; release and staging authority reconciled; doctor 0 failing. Live Census all-time at verification: 9 game loads, 8 leagues founded, 4 first weeks, 6 games, 3 trades, 30 active minutes. The player card is checked by a browser download test, not by a person sharing one; the stylesheet subset was compared pixel by pixel against the full sheet on 14 public pages in two widths and both colour schemes before release. Final S133 release at aa2eaffc2778d00caabf595c2ec0439feb3b766c, artifact 25411d8f: a measurables glossary on Guides (guides.html#measurables: wingspan and arm, hands, frame types, RAS, Speed Score, catch radius, body programmes), mirrored in agents.json and llms.txt and tied to the engine's frame labels and Speed Score formula by a test; the third wave's independent-review fixes (player-card accent reads at 4.5:1 for all 32 clubs on an opaque tile, long names shrink to fit, Auto Backups visible to every browser, recovery panels unhidden when setup fails, Census scenario copy describes what is counted). Review: 7 findings fixed in round 1, round 2 passed. Hosted CI green (run 46088087941); staging 14/14 and 10/10; API run 46110633548; production promotion run 46116105991 with 10/10 provenance; the live CSP admits the Turnstile script and frame (challenges.cloudflare.com in script-src and frame-src); hosted performance verified; visual receipt 214 captures reviewed (owner-approved), 0 blocking; release and staging authority reconciled; doctor 0 failing. Live Census all-time at verification: 11 game loads, 1 returning load, 10 leagues founded, 4 first weeks, 6 games, 3 trades, 30 active minutes. After release, a ten-season probe at aa2eaffc (reports/s133-frame-realism-probe.json, 15,275 player-seasons) showed frame moving outcomes in football's direction (Compact backs break 27% more tackles, Long and Thick carriers fumble about 37% less, Power rushers take 11% more sacks), with games missed by frame not measured (probe defect); the mid-career opt-in fix gained a test with a negative control. Follow-up S133 release at f58cb3aff8dde6a49b07ba4ffdd1c6a4a13f38f3, artifact 8ffeaa21: the press kit and Contact are sections of About & Press (/press.html and /contact.html 301 to #press and #contact, checked live); detailed Community Stats is offered before setup as an unticked box beside Start Your Franchise (it counts as offered only when the visitor started from that button or touched the box, and applies after the league exists; the in-game card stays the fallback); a browser that opts in mid-career no longer reports its next advance or league as its first (test with a negative control). Injuries by frame were measured over ten seasons (reports/s133-frame-injury-probe.json: Lean bodies hurt 6.5% more per 1,000 snaps, Thick 5.5% less, Long ball carriers 15.4% less), closing the first probe's games-missed gap. The stylesheet split by screen was not done: the largest screen-only block is 2.4 KB and a lazy split risks the cascade. Review: 7 findings fixed in round 1, round 2 passed. Hosted CI green (run 46148300817); staging 10/10; production promotion run 46184909518 with 10/10 provenance; backend unchanged since aa2eaffc; hosted performance verified; visual receipt 206 captures reviewed (owner-approved; the sharing box first rendered as an uppercase form label and was fixed before approval), 0 blocking; release and staging authority reconciled; doctor 0 failing. Launch evidence (reports/s133-launch-evidence.json): routes and origin verified, one blocker left, the on-domain email round trip.


## 2026-12-02 — Session 134 — Exact technical release and bounded findings

All six selected L2 outcomes have dated execution evidence in the fresh S134 sidecar. Exact f8/d144 is deployed on independent staging and production, each14/14, and the API reports f8/schema4ready. Required CI11/11, actual hosted behavior,272 scoped pixel reviews and five-run performance pass are recorded in reports/s134-release-acceptance.json. Hosted raw units2990pass/5historicalskip/0fail and local Studio487/487 are separate; stale local full receipts were not refreshed by partial evidence.

The actual continuous24-season sample is complete and source/baseline/archive lineage verified. The unchanged native report retains career44on-target/17watch/2QBout-of-range, progressionwatch and fail/incomplete numeric integrity after the12M-node cap. Original raw numeric coverage remains unverified; no lossy snapshot scan or raised ceiling was substituted. Admission timing and original capture/smoke failures remain explicit. No public launch, measured user outcomes, financial result or fleet adoption is inferred.

## 2026-12-02 — Session 135 — Original raw coverage and exact release

Both selected L2 outcomes shipped against this invocation's acceptance. Raw coverage is complete for24continuous seasons, numeric integrity pass; maximum13119047nodes/2passes. This is original pre-serialization evidence, not a scan of lossy reconstructed snapshots. Actual native calibration summary:{"season":{"onTarget":44,"watch":0,"outOfRange":0},"career":{"onTarget":44,"watch":17,"outOfRange":2},"progression":"watch","numericIntegrity":"pass"}.

Exact715/e303 staging and production14/14, backend715/schema4, CI11/11, hosted3001pass5historicalskip0fail, nativeStudio487/487,218scoped pixel reviews and3-run lab performance are separate proved scopes. Strict full-green importer refusal, original heading/build-race failures, limited thumbnail scope, archive exception and unavailable native timing checker remain explicit. No local full-cache relabeling, public launch, player outcome or fleet adoption inferred.

Closing-record correction: the first closing Studio run was484/487 (three record failures,0skips): newest-last SIL order, exact prior DECISIONSentry preservation and the current-state archive pointer. Original raw log retained. Prior HEAD ledger bytes were restored before the new S135 append, pointers added, and native targeted24/24 controls passed unchanged. The stale status average was also reconciled to native SIL611 and the state vector regenerated. Final full closing rerun is recorded separately; no failed run was relabeled.

## 2026-12-08 — Session 136 — Beta-readiness pass and exact release

Verified: exact a232b7993b14b5be37acbd345c40f0bacc589ffe / 95003f7963daa6e9c445e273ae86c46437dff3a3528d0516985451ffc862d3f0 on staging 14/14 and production 10/10, backend source match with schema 4, CI 11/11, Deploy Pages 14/14, Deploy Backend 7/7, release authority verified, doctor 0 failing. Local runtime 1,393/1,393 and studio 495/495 (pre-record) are separate scopes; the local core shard did not finish and is covered only by the hosted gate.

Not verified: the full 22-item plan (11 shipped, 9 of those reduced); player-facing effect of any change; the returning-player landing order in captured evidence; small text on contact sheets; any independent second review of the visuals or the diff. The first candidate 8212218d failed CI and is recorded as such. The new Terms and Privacy wording has had no legal or founder review. Launch remains on hold for the three founder-run items.

## 2026-12-08 — Session 137 — Remaining plan items and exact release

Verified: exact 2754047c361308b7ffbf0e8c30ea2f516d78423b / 3d2e19b51fdb0399707586e2f3279ad0251412430bf2dc4e19e0a6aaa52f1d2a on staging and production, backend source match, CI run 48146419385, Deploy Pages 48160507207, Deploy Backend 48160515797. Local: studio shard 506/506 on 8b888c63; golden master 15/15, offseason-calendar 23/23, trade-market and injury-clock 10/10, theme-motion 3/3, four motion browser specs 16/16 on the released tree; the runtime, core, long and realism shards were not re-run locally on the released commit. CPU trade volume measured at 9.7-10.3 a season over three seeds and three seasons. Service-worker hand-over observed in Chrome with two builds, 4 of 4 runs.

Three earlier candidates (516b7159, 8b888c63, 1508f0ba) failed hosted gates and were not promoted. The golden master was regenerated as s137-v10 for the intentional league change; v9 is frozen by hash.

Not verified: a complete local run of every shard on the released commit (hosted CI is the full receipt); the full 22-item plan (13 items are reduced in scope and 2 deferred); any player-facing effect; the effect of the busier trade market on long-run league balance beyond three seasons; the 24-season realism window after the scout-split and trade changes; the service-worker hand-over in Firefox or Safari; the season review cards in a browser at season end (unit-tested and route-tested only); any independent review of the diff. No baseline trade count was re-measured this session: the old ceiling of four a season is the old code's own constant. Launch remains on hold for the founder-run items.

## 2026-12-09 — Session 138 — Reduced items finished, calibration measured, exact release

Verified: exact d6df6dc473ae70c38bda1b57b4d7b16731676eb0 / 15ef4b88d8938d05ed0d8176d4c7b54793f159004b5db02fe5a25ac614d2a990 on staging and production, backend source match, CI run 48219048976, Deploy Pages 48228135874, Deploy Backend 48228142743. Local: S138 test files 32/32 including the golden master v10-to-v11 check; streak, news, continuity, press and public-page files run directly and passing; boot budget, public-truth gate and build green. The local sim-contract and studio shard run was stopped by the host for low memory and was not restarted; the runtime shard was not run locally. Golden master v11 differs from v10 only in league.gameArchive in two scenarios. Hosted 24-season baseline on the S137 engine: Realism Sweep 48185277576.

Correction to earlier records: "season realism 44/44 on target" in S134, S135 and S137 describes figures after a season-end step that rescales starters to the target average. It is not evidence that the play engine produces those rates.

Not verified: a complete local run of every shard on the released commit (a local run of two shards was stopped by the host for low memory and was not restarted; hosted CI is the full receipt); the full 22-item plan; any player-facing effect; how often streak headlines and the crisis event fire over a long league, and their effect on morale and owner pressure beyond the three-season golden master; the snapped breakpoints at in-between widths; the interception lever (no before/after run); the first candidate 3512fa78 failed hosted CI and was replaced; any independent review of the diff. Launch remains on hold for the founder-run items.

## 2026-12-09 — Session 139 — Interception change measured and released

Verified: exact 90c6154fbdb625b7a1f912b3275ebc9880e38ff1 / d4bddd3006ca7818186412f3f47b4cd686e868e986ef1616ce09929b44a7b593 on staging and production, backend source match, CI run 48286217412, Deploy Pages 48294963597, Deploy Backend 48294970622. Local: monte-carlo-regression and session90-development-environment 16/16, public page tests 42/42, golden master v12 generated; no complete local shard run (hosted CI is the receipt). Same-window 24-season runs before (48185277576) and after (48257923697): long-career QB interceptions 54.7 to 75.8 against 90.

Not verified: whether the RB career receiving move (+30%/+27% to +40%/+36%) is an effect of the change or run-to-run variation, since there is one run on each side; scoring and competitive balance beyond what the CI realism gates check; the effect on leagues already in progress; a complete local run of every shard on the released commit (hosted CI is the full receipt); the full 22-item plan; any player-facing effect; any independent review of the diff. Launch remains on hold for the founder-run items.

## 2026-12-09 — Session 140 — Reserve-back retirement measured and released

Verified: exact 31d573b47cfe85424f9a623f217ff9c9d3c1e4e2 / 3e9d0c1bf49c730fd967d283d69982a860baae68e4bf015f707ce0db637b694a on staging and production, backend source match, CI run 48389366901, Deploy Pages 48403900210, Deploy Backend 48403908555. Local: focused engine files 37/37 at c2923489 (golden master, session108, session90, monte-carlo); studio shard at closeout. Not run locally: the other shards and the browser suite on this commit. Same-window 24-season runs before (48257923697) and after (48353128258): long-career RB games 117.19 to 106.95 against 88; career summary 45/15/3 to 47/15/1.

Not verified: how much of the movement is the rule and how much is run-to-run variation, since there is one run on each side; that reserve backs were the main cause of long careers (the rule closed about a third of the gap); the effect on leagues already in progress; a complete local run of every shard on the released commit (hosted CI is the full receipt); the full 22-item plan; any player-facing effect; any independent review of the diff. Launch remains on hold for the founder-run items.

## 2026-12-10 — Session 141 — Save transfer, daily board and tackle scale released

Verified: exact 85572c72c6f06efd7a71e369fe1df145ab88f670 / c685540f74fdc834e59d814f628a47f014c2e5241b05deb41331a038ed05e85c on staging and production, backend source match and schema version 5, CI run 48483549793, Deploy Pages 48493709747, Deploy Backend 48494054490. Local: studio shard 506/506; test/daily-board-save-transfer.test.js with test/create-api-client.test.js in one process 18/18; golden master 15/15 at c1a98887; full suite not run locally. Same-window 24-season runs before (48353128258) and after (48458663611): career tackles on target for DL, LB and DB; career summary 47/15/1 to 49/12/2; season 44/44.

A synthetic save went through the production transfer route and came back equal, a second collection was refused, and the day's board answered 200 (reports/s141-live-feature-check.json).

Not verified: a save transfer or a daily score made from a real browser (the live check ran from node; no tests-ui spec); a daily score post against production; how much of each calibration movement is the lever and how much is run-to-run variation, with one run on each side; which of the three levers caused the two figures that got worse; the effect on leagues already in progress; a complete local run of every shard on the released commit (hosted CI is the full receipt); any player-facing effect; any independent review of the diff. Launch remains on hold for the founder-run items.

## 2026-12-11 — S142 recovery

Hosted CI at fc72e3f2 covered the two browser journeys and the SQL statement-coverage change. Production role application remained unverified.

## 2026-12-12 — S143 technical deployment

Exact staging 14/14, production 14/14, backend schema 5 ready. Pages 48931835303, backend 48931837789. Exact hosted CI had all 11 required jobs green. The first candidate failed Studio assertions and did not publish. Targeted browser suites used isolated community fixtures, and staging has no independent Community Stats database.

<!-- ledger-roll:pointer -->
---

Older entries are retained verbatim in `context/archive/TRUTH_AUDIT.archive.md`. Nothing is summarised or removed on the way; the live file holds the working set only (newest 10 entries), so a reader does not pay for the whole project's history to learn what is true this week.
