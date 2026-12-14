# Closeout Brief — Franchise Architect: Football — 145

Position-specific player evaluations lead with ratings and recorded production. New recruits and rosters use more varied fictional portraits. The full-body view stays available on demand and existing careers preserve their faces. A GM can compare two players, preview a lineup change, and find the actual result in Club Chronicle.

## First technical release

Staging, production Pages and the Community API served the first S145 build, `2c9f8ded`. CI 49264788776 passed all 11 required jobs. The build passed 339 responsive captures across desktop, tablet and phone. Staged median Largest Contentful Paint was 492 ms desktop and 480 ms phone width across seven runs per profile.

## Roster performance follow-through

Roster portraits now yield to keyboard and pointer actions, guarded simulation, and pending or open player dossiers. The cached roster resumes with the same rendered portraits.

Pages source 28fd6369 passed all 11 required CI jobs in run 49302415016 and 339 responsive captures in workflow 49303731697. Staging and production each passed 14 provenance checks. Community API source 2c9f8ded returned HTTP 200 with schema 5 ready.

Across five pairs per profile, dossier paint fell from 824 ms to 419 ms on desktop and from 780 ms to 388 ms at phone width versus the pre-audit build. Guarded week advance rose from 1,433 ms to 1,467 ms on desktop and from 1,472 ms to 1,485 ms at phone width. The 30-season save encoded to the same size on both builds. Across seven browser-timed pairs at phone width, median Resume click-to-ready was 1,132 ms before the audit and 1,141 ms on the final build. A separate seven-pair comparison against the first S145 release measured 1,132 ms and 1,131 ms. Field results remain unmeasured.

The exact Pages release copied 18 visible comparisons across two browser profiles, including two rival-club comparisons. The largest captured browser payload was 696 bytes. The desktop test captured the clipboard write in an isolated tab. The phone-width test forced clipboard denial and verified the selected fallback text. No copy made a network request or changed the lineup or game week. The 30 exact-source local rule cases preserved the same outcomes and token counts. Outside-model decision quality is still unmeasured.

[Matched browser and release evidence](../reports/s145-roster-priority-release.json)

## Save recovery and first offseason

Exact staging verified the desktop worker and phone-width in-page runtime. In each fresh browser profile, a rejected checkpoint displayed a warning. Retry saved the applied week without advancing again, and reload restored it. An offline download included the active week and appearance recipes. A malformed import was rejected before the snapshot import ran, and the active career stayed open.

The browser advanced through the first season review to the retirements stage and reopened that exact state after reload.

## Scouting-card and roster repair

Downloaded scouting cards show the player silhouette and fictional club name. Four desktop and phone-width exports across dark and light themes matched the staged pixels in production. Roster player thumbnails now draw even when the browser repeatedly offers short idle slots, while foreground simulation and dossier work retain priority. The staged trade updated the club kit and preserved the face, body recipe and phone-width dossier after save export, import and reload.

Pages 3f517267 passed 11 required CI jobs, 339 responsive captures and 14 provenance checks on each Pages origin. The Community API independently returned HTTP 200 with schema 5 ready on 2c9f8ded. The staged homepage exceeded the 1.8-second lab target. A separate set of four paired phone-width navigations measured median Largest Contentful Paint of 4498 ms on staging and 3938 ms on the prior live build. Both origins served identical homepage bytes in all eight navigations. The beta performance check remains open.

Five matched browser pairs per profile. Median timings for the desktop worker were 419 to 420 ms for the dossier, 1456 to 1501 ms for a guarded week advance, and 10925 to 10948 ms for reopening the 30-season save. Median timings for the phone-width in-page runtime were 391 to 392 ms for the dossier, 1469 to 1457 ms for a guarded week advance, and 10825 to 11390 ms for reopening the 30-season save.

[Exact release evidence](../reports/s145-player-card-release.json)

## Remaining acceptance

Production database role verification, mailbox delivery and reply, a named support operator, blinded portrait recognition, paired Football GM playtests, and public-beta or launch authority remain open. Wider desk redesign and agent proposal benchmarking retain their audit acceptance.

[Ranked audit](AUDIT_2026-12-14.md)
