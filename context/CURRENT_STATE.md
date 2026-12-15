# Current State

## 2026-12-14 — Session 145 — Player dossier and lineup decisions

The dossier prioritizes position ratings and recorded production. Portraits use more varied face shapes and complexions, with full body available on demand. The team workspace compares two players, previews lineup order and records usage in the Club Chronicle. New leagues and returning careers have distinct entry points. The public sample and lineup exercise run without writing a guest franchise.

The Desk now calls the manual export AI Advisor Brief, and the Depth Chart explicitly offers a brief for an AI chat. Roster and Depth Chart observe cached player rows even when the result arrives offscreen. Portrait work starts when rows become visible and still yields to simulation and the player dossier. Pages f0303fd7 passed all 11 required CI jobs, all 339 responsive checks and 14 provenance checks on each origin. The Community API reported schema 5 ready on 2c9f8ded.

Player profiles now show stable fictional high-school and college paths, career totals and position records from the current league, and identifiable workout, recovery, offseason and occasional club updates. A club can use the existing offseason program slot for one eligible skill. The Team room shows position strengths and offers an All Positions depth chart with every roster player in one view. Pages bdbd0c9d passed all 11 required CI jobs, 339 responsive checks and 14 provenance checks on each origin. The Community API reported schema 5 ready on 2c9f8ded.

The dossier Personal File now shows a seeded birthplace locality, region when available, and country for fictional players whose careers have a birth country. It keeps football upbringing separate and derives the location when the profile is opened. Pages 0fd87b64 passed 11 exact CI jobs, 339 responsive checks, and 14 provenance checks on both origins. Both themes at desktop and phone widths showed the same seeded locations. A career saved on the previous release showed the same birthplace after upgrading again. The Community API remained ready on schema 5.

In an isolated PostgreSQL 17.11 database running the deployed Community API storage code and intended grants, twelve real connections in two pools queued at the admission lock. Each cap race admitted one transfer and rejected eleven. The final totals were 64 files and 256 MiB of logical payload across separate cases. Duplicate upload, one-time collection, expiry replacement, and retry after the three-second lock timeout passed. Production database role and write acceptance remain open. The current staged artifact generated the 96-player portrait study kit with 12 trials per mode. Automated checks exercised the phone face task and desktop frame task, including local result exports. The study has zero human participants.

The Hall of Fame counts the award archive once per candidate batch and reads title and club records directly from player seasons. It no longer builds full player timelines to display the ballot and gallery. Pages cdb8fd0d passed all 11 exact CI jobs, all 339 responsive checks and 14 provenance checks on each origin. The browser-rendered Hall of Fame ballot and gallery showed the same content in both themes at desktop and phone widths on the baseline, staging and production. The staged homepage passed its lab gate at 1140 ms desktop and 1028 ms at phone width. The Community API reported HTTP 200 with schema 5 on 2c9f8ded.

The homepage embeds a full-size WebP of its current screenshot. The compressed HTML fell from 154,414 to 98,312 bytes in the like-for-like gzip measurement, a 36% reduction. Staging and production delivered fewer homepage bytes at desktop and phone widths and retained the original public JPEG URL. On staging, seven cold runs per profile measured median Largest Contentful Paint at 4468 ms on desktop and 4356 ms at phone width. That earlier run missed the homepage performance gate. Direct HTTP probes from the workstation measured median first-byte times of 2210 ms on staging and 1941 ms on the Pages alias serving the same bytes. Field results remain unmeasured.

Downloaded scouting cards show the player silhouette and fictional club name. Four desktop and phone-width exports across dark and light themes matched the staged pixels in production. Roster player thumbnails now draw even when the browser repeatedly offers short idle slots, while foreground simulation and dossier work retain priority. Pages 3f517267 passed 11 required CI jobs, 339 responsive captures and 14 provenance checks on each Pages origin. The Community API independently returned HTTP 200 with schema 5 ready on 2c9f8ded. The staged homepage exceeded the 1.8-second lab target. A separate set of four paired phone-width navigations measured median Largest Contentful Paint of 4498 ms on staging and 3938 ms on the prior live build. Both origins served identical homepage bytes in all eight navigations. That earlier run missed the beta performance check.

The prior roster build 28fd6369 passed all 11 required CI jobs in run 49302415016 and 339 responsive captures in workflow 49303731697. Staging and production each passed 14 provenance checks. Community API source 2c9f8ded returned HTTP 200 with schema 5 ready. Roster portraits now yield to keyboard and pointer actions, guarded simulation, and pending or open player dossiers. The cached roster resumes with the same rendered portraits. Production restricted-role application, mailbox delivery and reply, a named support operator, blinded recognition and paired playtesting, and beta or launch approval remain open.

## 2026-12-12 — Session 144 — The first scouting call and the trade deadline

The Football GM comparison led to a playable opening decision, offline deadline replay, traceable dynasty history, and a Co-GM briefing that runs locally. Saves and Backups and Load Log meet the 44-pixel control target. Staging and production serve 3e58806c and the API reports schema 5 ready. Verify the restricted production database role, confirm the support mailbox and operator, and measure the paired Football GM trial before beta or launch approval. See LATEST_HANDOFF for the release identity and evidence.

## 2026-12-12 — Session 143 — Save transfer and daily score feedback

The game asks before consuming a transfer code and replacing the open league. The daily panel shows the local score, the acknowledged shared best, and the public board separately. On a refused submission it preserves the local result and still shows the public board when available. The score and callsign controls stay hidden when sharing is off.

Staging and production serve 2d86a22e/f1f97ccd, and the production Community Stats API reports the same source. See LATEST_HANDOFF for verification and rollback.

## 2026-12-11 — Session 142 — Recovered S141 follow-up

Git includes browser coverage for save transfer and the daily board, plus SQL grants for pulse_daily, daily_scores and save_transfers with a statement-coverage test. The SQL was prepared for the operator; its production application is unverified. S141's last verified deployment remains 85572c72. The doctor now flags that release as behind repository HEAD. The quarterback rushing era finding is recorded in audit item 6; no change was made to simulation behavior.

## 2026-12-10 — Session 141 — Save transfer by code, a shared daily board, and calibration on one tackle scale

Session 141 acted on three founder decisions of 2026-12-09: bot checks stay off; build both a short-lived server save transfer and a shared daily board; research the calibration targets and reconcile them. The 22-item plan in docs/AUDIT_2026-12-08_SESSION136.json now stands at 15 shipped in full, 4 shipped reduced in scope, 2 dropped on corrected premises and 1 deferred (the founder-run launch items). It is still not complete.

Move to Another Device (Saves panel) encrypts the league in the browser under a one-time 12-character code; the community service holds only ciphertext under a hash of the code, for one hour, and hands it over once. Today's League is scored on the weekly objective machinery and posts the first-season result to a shared board for the UTC day under a generated callsign; posting needs Community Stats on. Community schema is version 5.

Calibration: the season tackle target was on the solo scale and the career target on the combined scale. Real team rows for 2023-2024 are in docs/calibration/nfl-team-tackles-2023-2024.csv, and the season target moved to the combined scale. Older quarterbacks scramble less; backs aged 29 or more who are not the lead back retire sooner. On the same hosted 24-season window, long-career tackles went DL 223.48 to 301 (324), LB 446.23 to 569 (612), DB 365.68 to 409 (486), all on target; RB games 106.95 to 104.59 (88); QB rushing yards 2448.65 to 2385.73 (1750), still out of range. Career summary 47 / 15 / 1 became 49 / 12 / 2.

Exact application 85572c72c6f06efd7a71e369fe1df145ab88f670, artifact c685540f74fdc834e59d814f628a47f014c2e5241b05deb41331a038ed05e85c, is verified on independent staging and production; the backend reports the same source. Health remains yellow and public-unlaunched: email delivery, founder approval and the lifecycle step are founder-run and unchanged.

Prior session narrative retained verbatim in context/archive/CURRENT_STATE_BEFORE_S141.md.
