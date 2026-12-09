# Latest Handoff — Session 140 → Session 141

## Where We Left Off

Session Intent: implement the full 22-item plan in order, then close out, push main and fully deploy. Outcome: Partial — plan at 13 full, 6 reduced, 2 dropped on corrected premises, 1 deferred. Deploy: staging and production at 31d573b47cfe85424f9a623f217ff9c9d3c1e4e2 / 3e9d0c1bf49c730fd967d283d69982a860baae68e4bf015f707ce0db637b694a, backend at the same source.

## What Shipped

- Running backs: src/engine/offseasonSimulator.js retirementChance has a floor for backs aged 28 or more with 3 or fewer starts and under 60 carries the season before (28% at 28, 40% at 29, 50% at 30 and over). Golden master s140-v13; v12 frozen by hash.
- Measured on the same hosted 24-season window, before (Realism Sweep 48257923697) and after (48353128258): long-career RB games 117.19 to 106.95 against 88; receptions 213.45 to 204.92 against 152; receiving yards 1714.57 to 1661.91 against 1260; rushing touchdowns 44.46 to 42.76 against 34. Median retirement age of qualified backs 30. Long-career QB interceptions 75.83 to 74.10 against 90. Career summary 45 / 15 / 3 became 47 / 15 / 1; season 44 of 44.
- The public simulation page and a release note state the result and what is still off.

## How the measurement was made

Same method as S139: the rule was committed to main as c2923489 with its golden master, which does not publish production; the Realism Sweep was dispatched on main; production was promoted only after the run was read. CI on c2923489 failed once in one browser test on a dropped connection (read ECONNRESET in tests-ui/play-mode-smoke.spec.js); the release candidate 31d573b4 is the commit that carries the hosted gate.

## Acceptance and Exact Release

Local: focused engine files 37/37 at c2923489 (golden master, session108, session90, monte-carlo); studio shard at closeout. Not run locally: the other shards and the browser suite on this commit.

Hosted at 31d573b47cfe85424f9a623f217ff9c9d3c1e4e2: CI run 48389366901, Deploy Pages 48403900210, Deploy Backend 48403908555. Staging and production provenance verified against static/deploy-manifest.json; release authority reconciled; doctor run.

## Operational Boundaries and Next Work

Still open in the plan: bot checks and the least-privilege database role (item 2), a tokenless device transfer (item 7), a shared daily board (item 8), CI weight (item 14; a sparse checkout was rejected because 50 tests read the screenshots), the developer surface behind ?dev=1 (item 17, kept by design), the rest of calibration (item 6) and the founder-run launch items (item 22).

Calibration left, none of it an engine lever: RB career games 22% high and RB career receiving about a third high (starter seasons run 2.57 receptions a game against a career-implied 1.73); defensive career tackles 25-31% low (starter seasons run DL 2.04, LB 4.54, DB 3.93 tackles a game against career-implied 2.79, 5.19, 4.15); QB career rushing yards 40% high (target from an older era). In each case the season target table (src/stats/profiles/pfrRecentWeightedProfile.js) and the career target table (pfrCareerWeightedProfile.js) disagree. The source rows are not in the repo. Next step is to obtain them, or a founder ruling on which table is right.

CDR reviewed — no new creative direction this session. No launch or lifecycle change.

Founder-run, in order:
1. Read the Terms and Privacy wording added in S136.
2. Decide: bot checks on Census posts (privacy notice says off), consent for default-on counters in the EU, monetization, server-side saves for a device transfer, a server table for a shared daily board.
3. Verify email delivery end to end.
4. node scripts/set-vault-status.mjs --apply --founder-go (only after 1-3).
5. Answer two owed Ark requests: 01K8A6N3B4AB07BFD27E283C69 (deploy path) and 01K7M0GRVA057334E9DCD2F0F3 (CANON-057).
6. Rule on the calibration targets above, or supply the source rows.

Prior session narrative retained verbatim in context/archive/LATEST_HANDOFF_BEFORE_S140.md.
