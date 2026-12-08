# Latest Handoff — Session 137 → Session 138

## Where We Left Off

Session Intent: implement the full S136 plan in order, then close out, push main and fully deploy. Outcome: Partial — S137 finished or advanced nine more items; the plan stands at 5 full, 13 reduced, 2 dropped on corrected premises, 2 deferred. Deploy: staging and production at 2754047c361308b7ffbf0e8c30ea2f516d78423b / 3d2e19b51fdb0399707586e2f3279ad0251412430bf2dc4e19e0a6aaa52f1d2a, backend at the same source.

## What Shipped

- Today's League: public/lib/weeklyChallenge.js dailyChallenge(), own seed namespace, link ?challenge=daily, button on the start page. Not scored; no shared board.
- Start page: scenarios, daily league, weekly challenge and friend code sit in one "More ways to start" disclosure (#moreWaysToStart). A challenge link or code opens it. Four browser specs open it first.
- Player card: src/engine/playerComparables.js, up to three same-position players by overall, age, archetype and weight. Potential and scouting are never inputs (negative control). Prospects get none.
- Draft board: scoutSplit() gives each prospect a 4, 6 or 8 point band from id and year only; scoutedPotential draws inside that band. SCOUTED_POTENTIAL_FOG is now ±8 with bands [4, 6, 8]; the average band is still 6.
- Season review: src/engine/seasonLuck.js, expected wins from points (exponent 2.37) scaled so the league's expected wins sum to the wins played, plus the one-score record. Fed from team.season.weekResults because the game archive is capped at 272 games and loses week 1 once the playoffs are added. The what-if card now calls GET /api/what-if-replay; before this it read state nothing wrote.
- CPU trades: weekly window weeks 2-10 (max 7), offseason window (max 4, each club once) after free agency. Measured 9.7-10.3 a season over three seeds and three seasons.
- News: src/engine/newsVoice.js, four or more seeded phrasings per story kind; the untrue "division leader" wording is gone.
- Service worker: no skipWaiting on install; SKIP_WAITING message from the Reload button or from a page load that finds a build waiting; precache is cache-only and never rewritten; other files network-first with an offline copy in a separate runtime cache. Chrome sometimes never activates the waiting worker, so the snippet unregisters and reloads if controllerchange is not seen in 2.5 s. Live two-build check: 4 of 4 runs end on the new build with one extra reload.
- Styles: --text, --fg, --bg2, --bg3 removed (near-white text and near-black fills on light-theme panels); global prefers-reduced-motion rule.
- Agents: ops/agent-play.mjs MCP stdio server (npm run agent), documented in llms.txt and agents.json.
- Public release note added to status.html.

## Acceptance and Exact Release

Local: studio shard 506/506 on 8b888c63; golden master 15/15, offseason-calendar 23/23, trade-market and injury-clock 10/10, theme-motion 3/3, four motion browser specs 16/16 on the released tree; the runtime, core, long and realism shards were not re-run locally on the released commit.

Hosted at 2754047c361308b7ffbf0e8c30ea2f516d78423b: CI run 48146419385, Deploy Pages 48160507207, Deploy Backend 48160515797. Staging and production provenance verified against static/deploy-manifest.json; release authority reconciled; doctor run.

Three earlier candidates were rejected by hosted gates and never promoted: 516b7159 (route contract session, unsafe spawn import, a retired word in player copy), 8b888c63 (the new trade market moved an injured player; the reduce-motion rule left a near-zero transition on every element; golden master not regenerated) and 1508f0ba (one expiry test skipped the medical step the game takes first). Each was fixed at the cause: injured players are excluded from CPU swaps, transitions are switched off outright under reduce-motion, the golden master is versioned as s137-v10 with v9 frozen.

## Operational Boundaries and Next Work

Not done from the plan: career calibration (item 6, needs a quiet 24-season window before and after); a shared daily board (needs a server table); the breakpoint scale and inline-style tokens (item 11); voice for the press conference and the Advisor (item 12); single-sourcing the remaining repeated site copy (item 1); a tokenless device transfer (item 7, storing saves on a server contradicts the privacy notice, founder decision); the least-privilege database role on the host.

Known and unchanged: league.gameArchive keeps 272 games, so week 1 box scores drop out once the playoffs are stored.

CDR reviewed — no new creative direction this session. No launch or lifecycle change.

Founder-run, in order:
1. Read the Terms and Privacy wording added in S136.
2. Decide: bot checks on Census posts (privacy notice says off), consent for default-on counters in the EU, monetization.
3. Verify email delivery end to end.
4. node scripts/set-vault-status.mjs --apply --founder-go (only after 1-3).

Prior session narrative retained verbatim in context/archive/LATEST_HANDOFF_BEFORE_S137.md.
