# Latest Handoff — Session 142 → Session 143

## Recovery checkpoint

Session Intent: recover the post-closeout S141 follow-up already committed on main. Hosted CI 48524590259 passed 11/11 at fc72e3f2; local community-store tests passed 19/19. The status board and Ark receipt at 24ded19e were already recorded. Browser tests and SQL grants landed at fc72e3f2, and quarterback target research landed at 55e534da. The live site remains on 85572c72 and the doctor flags release currency. The existing launch hold, unverified role application and unfinished calibration carry forward to Session 143.

## Session 141 history

## Where We Left Off

Session Intent: implement the full 22-item plan in order, then close out, push main and fully deploy. Outcome: Partial — plan at 15 full, 4 reduced, 2 dropped, 1 deferred. Deploy: staging and production at 85572c72c6f06efd7a71e369fe1df145ab88f670 / c685540f74fdc834e59d814f628a47f014c2e5241b05deb41331a038ed05e85c, backend at the same source.

## What Shipped

- Save transfer: public/lib/saveTransfer.js (lazy), routes POST and GET /community/v1/transfer/<32 hex> in src/community/server.js, table save_transfers. gzip then AES-GCM-256 under a key derived from the code (PBKDF2-SHA256, 150,000 rounds); 12 MiB limit; one hour; one collection; 4 uploads and 12 collections an hour per address; at most 64 held.
- Daily board: public/lib/dailyChallengeContract.js, public/lib/dailyChallengePanel.js (lazy), routes POST /community/v1/daily/score and GET /community/v1/daily/board, table daily_scores. Callsigns come from two 32-word lists and a number; typed names are refused. Three days stay open.
- Calibration: season tackle targets DL 30 to 47, LB 64 to 88, DB 60 to 70 in src/stats/profiles/pfrRecentWeightedProfile.js; an age factor on quarterback scrambling in src/engine/gameSimulator.js; a retirement floor for backs aged 29 or more in src/engine/offseasonSimulator.js. Golden master s141-v14; v13 frozen by hash.
- Measured on the same hosted 24-season window, before (Realism Sweep 48353128258) and after (48458663611): figures in CURRENT_STATE and in audit item 6.
- Privacy, help, FAQ, updates and simulation pages state the two features and the calibration result, including what got worse.

## How the release went

The first candidate c1a98887 failed CI in three new route tests: the runtime shard runs every file in one process and test/create-api-client.test.js removes globalThis.fetch. The tests now carry their own HTTP client (3538162f, CI 48470707501 green). The release candidate 85572c72 adds the notes and ignores /data/, where a locally run community service writes its pepper; an untracked copy was blocking the staging clean-tree check and the agent is not permitted to delete it.

## Acceptance and Exact Release

Local: studio shard 506/506; test/daily-board-save-transfer.test.js with test/create-api-client.test.js in one process 18/18; golden master 15/15 at c1a98887; full suite not run locally.

Hosted at 85572c72c6f06efd7a71e369fe1df145ab88f670: CI run 48483549793, Deploy Pages 48493709747, Deploy Backend 48494054490. Staging and production provenance verified against static/deploy-manifest.json; release authority reconciled; doctor run.

## After the closeout

fc72e3f2 (CI run 48524590259, 11/11) adds tests-ui/save-transfer.spec.js and tests-ui/daily-board.spec.js, grants for pulse_daily, daily_scores and save_transfers in ops/sql/community-least-privilege.sql, and a store test that fails when a table or statement is not covered by the grants. Not redeployed: git diff 85572c72 fc72e3f2 over public, src, server.js, package files, Dockerfile, the backend compose file and scripts/build-pages.mjs is empty, so the hosted site and backend at 85572c72 are what this commit would build. Plan count unchanged at 15 full, 4 reduced, 2 dropped, 1 deferred: item 2 waits on the founder applying the database role on the host, item 22 is founder-run, items 14 and 17 were narrowed because the wider version would break tests that read docs/visual-qa or the ?dev=1 surface S94 designed, and item 6 has two career figures out of range (quarterback rushing yards, where the season and career targets disagree and source rows are needed; defensive-line interceptions 0.63 against 1).

## Operational Boundaries and Next Work

Not covered: no browser (tests-ui) test exercises the transfer panel or the daily board panel; both are covered by node tests through the real routes. ops/sql/community-least-privilege.sql does not grant on pulse_daily, daily_scores or save_transfers, so it must be extended before the founder applies that role on the host.

Calibration left: QB career rushing yards 36% high (the season target of 292 times a 118-game career is about 2,030, so the season and career targets disagree); RB career games 19% high and receiving about 30% high; QB career passing touchdowns 24% high; DL interceptions 0.63 against 1; a team makes about 850 tackles a season against a real 1,071; 85+ inflation untouched.

Still open in the plan: least-privilege database role (item 2, founder-run on the host), the rest of calibration (item 6), CI weight (item 14), the developer surface behind ?dev=1 (item 17, kept by design) and the founder-run launch items (item 22).

CDR reviewed — no new creative direction this session. No launch or lifecycle change.

Founder-run, in order:
1. Read the Terms and Privacy wording, including the new save-transfer and daily-board sections.
2. Decide: consent for default-on counters in the EU; monetization.
3. Verify email delivery end to end.
4. node scripts/set-vault-status.mjs --apply --founder-go (only after 1-3).
5. Answer two owed Ark requests: 01K8A6N3B4AB07BFD27E283C69 (deploy path) and 01K7M0GRVA057334E9DCD2F0F3 (CANON-057).
6. Delete the local data/ folder in this checkout if it is not wanted (now ignored by git).

Prior session narrative retained verbatim in context/archive/LATEST_HANDOFF_BEFORE_S141.md.
