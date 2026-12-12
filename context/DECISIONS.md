# Decisions

Public-safe decisions only. Detailed internal decision history is maintained privately.



> Older entries S112 live verbatim in `context/archive/DECISIONS_S112-S112.md`.

## 2026-11-18 — Session 132 — A job on the line, and rivals who can be wrong

A general manager can be dismissed when owner patience reaches the dismissal line at the season review, and then chooses a club from a job market or starts a new league. Sandbox rules and a lobby that two or more general managers share are exempt; Relaxed difficulty warns but never dismisses. Free club switching is a Sandbox capability. The rules live at the command boundary so CPU code paths are unaffected. A league that has used Sandbox rules stays a Sandbox league, a lobby of one is a single-player league, and a general manager without a club cannot simulate, change rules or open a lobby.

Rival clubs draft on a per-club scouted read: the public board value moved toward the truth by the club's scouting accuracy and the prospect's projected round, plus club-specific noise. Accuracy is seed-derived per club plus its real scouting bonus. A delegated pick for the user's club reads the user's own board, so autopilot no longer sees through the fog. Accepted consequence: results after the first draft change (golden master s132-v5).

Feedback notes are sent only on Send, carry a fixed context and no identifier that is stored, and are deleted after 30 days. Error reports need sharing to be on; message text is kept only for the browser's own error types and all quoted text is removed.

The published mounts stay a declared contract; only the nested copies were removed. Minification is build-time only, with authored sources unchanged. No accounts for beta. The release label does not change until beta launch.

## 2026-11-19 — Session 132, second release — What the challenge board may say

The weekly challenge board publishes a count and enough to place one score, and nothing else: no median, no top-decile figure. It gives no figures below five browsers and republishes only when the count has moved by five, so two reads cannot be differenced to recover one browser's score. A browser posts only with Community Stats on, and posts each week's score once.

A staged weekly game plan applies to the next game only and is cleared after every simulated week, including inside a multi-week advance. The dials are bounded so a plan shifts play counts, run share and takeaways by single-digit percentages; results change for leagues that use them (golden master s132-v6).

GM Profile owns career, trophies, share cards and saves; Settings owns settings. Control ids were kept so saved habits and tests carry over. No accounts: the profile is local to the browser.

Barlow and Barlow Semi Condensed are bundled from the fontsource packages (SIL Open Font License). The package-trust gate returned REVIEW 60/100; registry, source, licence and absence of install scripts were checked by hand before install.

The least-privilege database role is prepared but not applied, because the service still runs its own migrations at start and would lose the rights it needs.

## 2026-11-24 — Session 133 — Default-on anonymous counts, and bodies in the sim

Studio decision: anonymous league totals (the Gridiron Census) are on by default with a one-click opt-out, and per-browser detail stays opt-in. The default-on part carries no identifier, stores nothing in the browser except the player's own off switch, honours Global Privacy Control and Do Not Track, and is inert outside a real page. The service keeps one total per metric per day and counts only the live origin. It is named the Gridiron Census because "League Pulse" is already an in-game screen. Several EU states require consent even for cookieless analytics; that is to be checked before launch.

A player's frame changes games through bounded edges against centres measured from the live league each game, never constants, and draws no random numbers. The separate aging curve for physical ratings is deferred, because shifting which ratings absorb development moves overall and needs its own parity window.

Pages that repeated other pages were folded into them with 301s rather than kept as thin destinations. Portraits remain byte-identical to saved looks unless club colours are passed.

## 2026-12-02 — S133 recovery — Preserve the stylesheet decision

The owner's 2026-11-29 decision keeps the shipped public stylesheet subset and the full game stylesheet. The per-screen split is closed, not carried. This recovery changes records only; no launch or lifecycle approval is inferred.


## 2026-12-02 — Session 134 — Comparable starts and honest recovery evidence

Weekly starts apply a common Balanced baseline and retain versioned setup provenance. Relevant settings/club changes permanently invalidate ranking eligibility; older unstamped saves remain playable with an explanation. The shared score board remains self-reported.

Cloud storage reuses the existing snapshot codec. Integrity/authentication covers stored bytes;64MiB source and10MB stored limits are separate physical boundaries, with bounded raw fetch for truncated files and a local-export fallback. No new dependency or account system was added.

Long diagnostics preserve one career across source/profile/config-bound checkpoints and retain incomplete progress separately from final reports. The actual24-season result is retained with its calibration misses and incomplete numeric scan. Serialized/rebuilt state is not evidence about unseen original raw numeric values.

Existing action tags were pinned to their observed official commits; explicit registry release-age/integrity checks enforce policy where the installed npm ignores its age setting. Native tooling ownership and a hash-checked nested visual-record adapter preserve this repository's authority. Admission timing limitations and failed capture/smoke observations remain documented rather than re-dated.

S134 conformance closeout: offline scan reports 0 ABSOLUTE gaps and 1 STRONG gap, CANON-045. Existing identity integration remains outside this selection: no new account/auth flow or launch transition was introduced. Keep the gap open for identity/launch readiness; deployment authorization remains bounded to the verified technical candidate. Manual, doctor-owned and portfolio checks are not claimed conformed.

## 2026-12-02 — Session 135 — Preserve original raw evidence before serialization

Numeric validation now uses an iterative cursor over the unchanged raw graph, with explicit per-pass and total bounds. Realism scans each completed season before JSON or warehouse omission can erase evidence; version2 checkpoints retain contiguous raw receipts and earlier failures. Legacy missing coverage is incomplete, and malformed/sparse controls fail closed. Gameplay/RNG were unchanged.

The actual24-season report and calibration findings remain unchanged evidence, independent of coverage success. Official CI archives were digest-verified and safely extracted under the founder's bounded exception for only runs46945028947/46945100592 at715f3d76; original Package Trust BLOCK verdicts remain. No archive code executed, dependency installed or broader trust policy changed. Public QA ran independently built local code matching the official artifact.

Canonical timing checker unavailable; genuine pre-edit evidence retained without fabricated conformance. Earlier authority heading and static build/read race failures remain documented. No hook bypass or public/lifecycle launch occurred.

## 2026-12-08 — Session 136 — Beta-readiness boundaries

No runtime LLM calls, no accounts before beta, no sandbox player editor before beta, and a roughly flat page count: the founder approved these with the S136 plan. One Help page replaces the three pages the plan proposed.

Census abuse is bounded per address per day and clips silently, so an honest device never sees an error and a forger learns nothing from the response. Bot checks stay off until the founder decides otherwise, because the privacy notice states they are off.

An audit item whose premise fails on reading the code is recorded as skipped-premise-corrected with the reason, not implemented and not quietly dropped. A release candidate that fails CI is replaced by a new candidate through the whole staging, receipt and promotion chain; nothing is re-run until green.

## 2026-12-08 — Session 137 — Uncertainty you can see, and one build per session

A scouting read may show how sure it is only if the estimate obeys that band and the band is drawn without reference to the truth. The scout split is keyed on prospect id and draft year; a band keyed on anything derived from real potential would tell the player which way the read is wrong.

A counterfactual shown to the player is arithmetic on recorded results and says so. The Luck Report takes its centre from the league (expected wins scaled to the wins played) because the textbook formula ran about a third of a win generous per club here and would have called every club lucky.

A new build never replaces files under an open game. The service worker serves one build's files for the life of a session and changes build only on a reload the player asked for or a fresh page load. Because the browser decides when a waiting worker activates, the page falls back to unregister-and-reload rather than trusting the request.

The daily league is unscored until there is a server board with the same abuse bounds as the Census.

## 2026-12-09 — Session 138 — Derive what the results already say; say only what the game knows

A fact the results already determine is derived from them, not stored beside them. The streak is read from played results on demand; a second stored number would be one more field that can go unwritten, which is exactly how it died.

A quote put in a character's mouth states only facts the game supplied for that game. Lines are selected by context and each is tested against every context that can select it.

An engine lever is not landed on a reading of one population. The interception change waits for the same 24-season window run before and after.

## 2026-12-09 — Session 139 — A lever lands on main to be measured, and reaches players only after the reading

When a measurement needs the host and a side branch cannot reach it, the change may be committed to main with its golden master, because main does not publish production. It is promoted only after the before and after runs on the same window are read, and reverted if they do not support it.

A result that helps the target and moves something else is reported as both. The interception change is kept; the running-back figures that crossed out of range in the same run are stated on the public page as not fixed.

## 2026-12-09 — Session 140 — A target disagreement is not fixed with an engine lever

Where a season target and a career target for the same statistic imply different per-game rates, the engine cannot satisfy both. Such a finding is recorded with both implied rates and left for source data or a founder ruling. Only findings with a mechanism in the engine (here, reserve backs staying on rosters) are changed, and then measured on the same window before and after.

## 2026-12-10 — Session 141 — Founder decisions of 2026-12-09 and how they were applied

Bot checks on community posts stay off for now. A short-lived server save transfer and a shared daily board were both built without accounts: the service never sees a transfer code or a readable save, and a board name is a generated callsign, never typed text. Calibration targets are reconciled from source rows kept in the repo; where a season target and a career target still disagree after that (quarterback rushing), the finding is recorded and not forced with a lever.

## 2026-12-11 — Session 142 — Keep grant coverage and deployment evidence distinct

Statement-coverage tests prove that the checked-in SQL includes the community tables and operations. Production role application requires separate operator evidence. Hosted CI at the follow-up revision and hosted application provenance are also separate receipts.

## 2026-12-12 — Session 143 — Player consent and score evidence

Receiving a save requires an explicit decision before the service consumes the code. The daily panel treats a service acknowledgement as evidence of the saved best. A public callsign or equal score cannot establish a participant's rank.

The canonical startup drain applied a recipient-reviewed propagation commit before the product edits. The historical CANON-045 account integration, CANON-058 wording and CANON-059 workflow wrapper gaps are tracked separately from this release. Heavy release proof used the shared capacity scheduler. This release covers the revised browser experience under CANON-055.

<!-- ledger-roll:pointer -->
---

Older entries are retained verbatim in `context/archive/DECISIONS.archive.md`. Nothing is summarised or removed on the way; the live file holds the working set only (newest 10 entries), so a reader does not pay for the whole project's history to learn what is true this week.
