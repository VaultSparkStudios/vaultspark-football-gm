import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { computeGoldenMaster, diffGoldenMaster, GOLDEN_MASTER_FIXTURE, HISTORICAL_GOLDEN_MASTER_FIXTURE, S118_GOLDEN_MASTER_FIXTURE, S119_GOLDEN_MASTER_FIXTURE, S131_GOLDEN_MASTER_FIXTURE, S132_V5_GOLDEN_MASTER_FIXTURE, S132_V6_GOLDEN_MASTER_FIXTURE, S132_V7_GOLDEN_MASTER_FIXTURE, S133_V8_GOLDEN_MASTER_FIXTURE, S133_V9_GOLDEN_MASTER_FIXTURE, S137_V10_GOLDEN_MASTER_FIXTURE, S138_V11_GOLDEN_MASTER_FIXTURE, S139_V12_GOLDEN_MASTER_FIXTURE, S140_V13_GOLDEN_MASTER_FIXTURE, S141_V14_GOLDEN_MASTER_FIXTURE, S144_V15_GOLDEN_MASTER_FIXTURE, GOLDEN_MASTER_SCENARIOS } from "../scripts/golden-master.mjs";

// S116 Phase 0: every multi-sport extraction step must leave football byte-identical.
// A mismatch names the drifted sections. Regenerate the fixture only for an
// intentional, separately justified behavior change: node scripts/golden-master.mjs --write
test("football is byte-identical to the committed golden master", async () => {
  const expected = JSON.parse(fs.readFileSync(GOLDEN_MASTER_FIXTURE, "utf8"));
  const actual = await computeGoldenMaster();
  const differences = diffGoldenMaster(expected, actual);
  assert.equal(actual.schemaVersion, expected.schemaVersion);
  const summaries = result => Object.fromEntries(Object.entries(result.scenarios).map(([id, scenario]) => [id, scenario.summary]));
  assert.deepEqual(summaries(actual), summaries(expected), `golden summaries changed:\n${differences.join("\n")}`);
  assert.deepEqual(differences, [], `golden master drifted:\n${differences.join("\n")}`);
});

test("versioned intentional behavior baseline preserves S116 and every original scenario and section", () => {
  const historicalBytes = fs.readFileSync(HISTORICAL_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(historicalBytes).digest('hex'), '4901d3487f119b9fc7485e139135a663738c32062668f7eaa66dc32517de1190');
  const historical = JSON.parse(historicalBytes), current = JSON.parse(fs.readFileSync(GOLDEN_MASTER_FIXTURE));
  assert.equal(historical.schemaVersion, 1); assert.equal(current.schemaVersion, 1);
  assert.deepEqual(GOLDEN_MASTER_SCENARIOS, [
    {id:'drive-20260306-BUF',seed:20260306,mode:'drive',controlledTeamId:'BUF',seasons:3},
    {id:'play-4113-CHI',seed:4113,mode:'play',controlledTeamId:'CHI',seasons:3}
  ]);
  assert.deepEqual(Object.keys(current.scenarios).sort(), Object.keys(historical.scenarios).sort());
  for (const [id, scenario] of Object.entries(historical.scenarios)) {
    const next = current.scenarios[id];
    assert.equal(next.summary.year, 2029); assert.equal(next.summary.phase, 'regular-season');
    assert.equal(next.summary.champions.length, 3);
    for (const key of Object.keys(scenario.sections)) assert.ok(Object.hasOwn(next.sections, key), `historical section removed: ${id}: ${key}`);
    assert.ok(Object.values(next.sections).every(value=>/^[a-f0-9]{64}$/.test(value)), 'every current section retains a SHA-256 identity');
  }
});

test("S119 passer-rating baseline preserves S118 and moves only the season passing tables", () => {
  const s118Bytes = fs.readFileSync(S118_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(s118Bytes).digest('hex'), 'd9b95a052a21e85b789a42d0d7320d55e7b50427f58f923fb5bc8ef832066b26');
  const s118 = JSON.parse(s118Bytes), s119 = JSON.parse(fs.readFileSync(S119_GOLDEN_MASTER_FIXTURE));
  // The passer rating now scales each term before clamping it. Nothing reads
  // the season rate except award tie-breaks, so every other section, including
  // awards, standings and champions, must be byte-identical to S118.
  assert.deepEqual(diffGoldenMaster(s118, s119).sort(), [
    'drive-20260306-BUF: seasonTable.passing changed',
    'play-4113-CHI: seasonTable.passing changed'
  ]);
  for (const id of Object.keys(s118.scenarios)) assert.deepEqual(s119.scenarios[id].summary, s118.scenarios[id].summary);
});

test("S131 injury-clock baseline preserves S119 byte-identical and keeps every section", () => {
  const s119Bytes = fs.readFileSync(S119_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(s119Bytes).digest('hex'), 'd1230f6155dfcfc115d2960edc0f6e45be61eda611951f1a435ffe0cdb56a0bb');
  const s119 = JSON.parse(s119Bytes), current = JSON.parse(fs.readFileSync(S131_GOLDEN_MASTER_FIXTURE));
  // An injury now costs the games its label states, which changes who plays
  // every week and so moves results league-wide. The new baseline may differ
  // in values, never in shape: no scenario or section is removed. The one
  // added section is the elevation-injury continuation ledger, which first
  // appears because an injured elevated player now serves his labelled week.
  for (const line of diffGoldenMaster(s119, current)) {
    if (/ added$/.test(line)) assert.equal(line, 'play-4113-CHI: league.admittedInjuryContinuations added');
    else assert.match(line, / changed$/, line);
  }
  assert.notDeepEqual(diffGoldenMaster(s119, current), [], 'the S131 baseline records an actual behavior change');
});

test("S132 rival-scouting baseline preserves S131 byte-identical and keeps every scenario", () => {
  const s131Bytes = fs.readFileSync(S131_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(s131Bytes).digest('hex'), 'e507876912facc646026c29141496fb2309acc29fd170d5554eac79fe35b8ab4');
  const s131 = JSON.parse(s131Bytes), current = JSON.parse(fs.readFileSync(S132_V5_GOLDEN_MASTER_FIXTURE));
  // Rival clubs now draft on a per-club scouted read, so who is drafted where
  // changes from the first draft on and results move league-wide. A section
  // may appear or disappear only where it is a ledger that exists once its
  // first event happens; every other difference is a changed value.
  const eventLedgers = [
    'drive-20260306-BUF: league.gmCareer added',
    'drive-20260306-BUF: league.rivalGmMemory changed (removed)',
    'play-4113-CHI: league.admittedInjuryContinuations changed (removed)',
    'play-4113-CHI: league.gmCareer added',
    'play-4113-CHI: league.rivalGmMemory added'
  ];
  const lines = diffGoldenMaster(s131, current);
  for (const line of lines) {
    if (!/ changed$/.test(line)) assert.ok(eventLedgers.includes(line), `unexpected shape change: ${line}`);
    else assert.match(line, / changed$/, line);
  }
  assert.notDeepEqual(lines, [], 'the S132 baseline records an actual behavior change');
  for (const id of Object.keys(s131.scenarios)) assert.deepEqual(current.scenarios[id].summary.champions[0], s131.scenarios[id].summary.champions[0], 'the season before the first changed draft is untouched');
});

test("S132 challenge-score baseline preserves v5 byte-identical and moves only the GM history sections", () => {
  const v5Bytes = fs.readFileSync(S132_V5_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v5Bytes).digest('hex'), 'b57decefff6fe62573635582e015496be9e4575932545b75e64902c04c94c292');
  const v5 = JSON.parse(v5Bytes), current = JSON.parse(fs.readFileSync(S132_V6_GOLDEN_MASTER_FIXTURE));
  // The GM season history gained three recorded totals. Nothing that is
  // simulated may move: results, rosters, awards and champions are identical.
  assert.deepEqual(diffGoldenMaster(v5, current).sort(), [
    'drive-20260306-BUF: dashboard changed',
    'drive-20260306-BUF: league.gmLegacy changed',
    'play-4113-CHI: dashboard changed',
    'play-4113-CHI: league.gmLegacy changed'
  ]);
  for (const id of Object.keys(v5.scenarios)) assert.deepEqual(current.scenarios[id].summary, v5.scenarios[id].summary);
});

test("S132 wording baseline preserves v6 byte-identical and moves only the sections that carry engine-written text", () => {
  const v6Bytes = fs.readFileSync(S132_V6_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v6Bytes).digest('hex'), '58e0e9acf054574d1d39093b0fe2f1269f366f77cb58754530aa88dbdd25f42e');
  const v6 = JSON.parse(v6Bytes), current = JSON.parse(fs.readFileSync(S132_V7_GOLDEN_MASTER_FIXTURE));
  // Engine-written copy dropped the process words ("receipt", "ledger" ...).
  // That text lives in the news feed, the event log, the stewardship reports
  // and the dashboard. Nothing simulated may move: players, teams, results,
  // stat tables, the draw position of the random stream and champions are
  // identical.
  assert.deepEqual(diffGoldenMaster(v6, current).sort(), [
    'drive-20260306-BUF: dashboard changed',
    'drive-20260306-BUF: league.eventLog changed',
    'drive-20260306-BUF: league.gmStewardshipReports changed',
    'drive-20260306-BUF: league.newsFeed changed',
    'play-4113-CHI: dashboard changed',
    'play-4113-CHI: league.eventLog changed',
    'play-4113-CHI: league.gmStewardshipReports changed',
    'play-4113-CHI: league.newsFeed changed'
  ]);
  for (const id of Object.keys(v6.scenarios)) {
    assert.deepEqual(current.scenarios[id].summary, v6.scenarios[id].summary);
    assert.equal(current.scenarios[id].sections['session.position'], v6.scenarios[id].sections['session.position'], 'the random stream is at the same draw');
  }
});

test("S133 Frame Matters baseline preserves v7 byte-identical and moves the simulation from the first game", () => {
  const v7Bytes = fs.readFileSync(S132_V7_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v7Bytes).digest('hex'), '9f109807151189f5c0c4262aaba5d71e581d66f1979bcfd99f1bd51549a0a752');
  const v7 = JSON.parse(v7Bytes), current = JSON.parse(fs.readFileSync(S133_V8_GOLDEN_MASTER_FIXTURE));
  const lines = diffGoldenMaster(v7, current);
  // Sections appear and empty out where different games create or clear them
  // (an admitted injury continuation, a rival GM's memory). Scenarios may not
  // appear or go missing.
  for (const line of lines) assert.doesNotMatch(line, /scenario missing|unexpected scenario/, line);
  // Bodies now edge blocking, rushing, coverage, catches, tackles, fumbles and
  // injuries, so results, rosters and the stat tables all move.
  for (const id of Object.keys(v7.scenarios)) {
    assert.ok(lines.includes(`${id}: league.players changed`), `${id}: rosters moved`);
    assert.ok(lines.includes(`${id}: league.schedule changed`) || lines.some((line) => line.startsWith(`${id}: `) && /stat|season/i.test(line)), `${id}: results moved`);
    assert.notDeepEqual(current.scenarios[id].summary.champions, v7.scenarios[id].summary.champions, "the change reaches who wins");
    assert.equal(current.scenarios[id].sections['league.settings'], v7.scenarios[id].sections['league.settings'], 'league settings are untouched');
  }
});

test("S133 aging baseline preserves v8 byte-identical and moves only from the first offseason", () => {
  const v8Bytes = fs.readFileSync(S133_V8_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v8Bytes).digest('hex'), '0404689fe13411fddf1e4af3ee4a109853249f45e5fbd341b272df227a9f589d');
  const v8 = JSON.parse(v8Bytes), current = JSON.parse(fs.readFileSync(S133_V9_GOLDEN_MASTER_FIXTURE));
  const lines = diffGoldenMaster(v8, current);
  assert.notDeepEqual(lines, [], 'the aging rule records an actual behavior change');
  for (const line of lines) assert.doesNotMatch(line, /scenario missing|unexpected scenario/, line);
  for (const id of Object.keys(v8.scenarios)) {
    assert.ok(lines.includes(`${id}: league.players changed`), `${id}: rosters moved`);
    assert.deepEqual(current.scenarios[id].summary.champions[0], v8.scenarios[id].summary.champions[0], 'the first season, before any offseason, is untouched');
  }
});

test("S137 livelier-league baseline preserves v9 byte-identical and moves rosters, transactions and results", () => {
  const v9Bytes = fs.readFileSync(S133_V9_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v9Bytes).digest('hex'), '9b386a9b531e2960cb0ffffa70e26e493829212390d7afd94aa8575757ecdf1d');
  const v9 = JSON.parse(v9Bytes), current = JSON.parse(fs.readFileSync(S137_V10_GOLDEN_MASTER_FIXTURE));
  const lines = diffGoldenMaster(v9, current);
  // Weekly and offseason CPU trades and the scout-split potential read change
  // who plays where from week 2 of the first season. Scenarios may not appear
  // or go missing; league settings are untouched.
  for (const line of lines) assert.doesNotMatch(line, /scenario missing|unexpected scenario/, line);
  for (const id of Object.keys(v9.scenarios)) {
    assert.ok(lines.includes(`${id}: league.players changed`), `${id}: rosters moved`);
    assert.ok(lines.includes(`${id}: league.transactionLog changed`), `${id}: the trades are on record`);
    assert.equal(current.scenarios[id].sections['league.settings'], v9.scenarios[id].sections['league.settings'], 'league settings are untouched');
    assert.equal(current.scenarios[id].summary.year, 2029);
    assert.equal(current.scenarios[id].summary.champions.length, 3);
  }
});

test("S138 full-season archive baseline preserves v10 byte-identical and moves only the game archive", () => {
  const v10Bytes = fs.readFileSync(S137_V10_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v10Bytes).digest('hex'), '5a0278b120bdc7daa0bde816076e00e88b19af53ec76be44ff20313c9a7691f5');
  const v10 = JSON.parse(v10Bytes), current = JSON.parse(fs.readFileSync(S138_V11_GOLDEN_MASTER_FIXTURE));
  // The archive keeps the 13 playoff games beside the 272 regular-season
  // games instead of letting them push Week 1 out. Nothing that is simulated
  // may move: results, rosters, awards, the random stream and champions are
  // identical.
  assert.deepEqual(diffGoldenMaster(v10, current).sort(), [
    'drive-20260306-BUF: league.gameArchive changed',
    'play-4113-CHI: league.gameArchive changed'
  ]);
  for (const id of Object.keys(v10.scenarios)) {
    assert.deepEqual(current.scenarios[id].summary, v10.scenarios[id].summary);
    assert.equal(current.scenarios[id].sections['session.position'], v10.scenarios[id].sections['session.position'], 'the random stream is at the same draw');
  }
});

test("S139 interception-bounds baseline preserves v11 byte-identical and moves play results", () => {
  const v11Bytes = fs.readFileSync(S138_V11_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v11Bytes).digest('hex'), '9889e862ca892503ff9d49fa633d5128566b1b8743a2659457d05489b17079b9');
  const v11 = JSON.parse(v11Bytes), current = JSON.parse(fs.readFileSync(S139_V12_GOLDEN_MASTER_FIXTURE));
  // More passes are intercepted in play, so every scenario's results move.
  // The scenario set itself is unchanged.
  assert.deepEqual(Object.keys(current.scenarios).sort(), Object.keys(v11.scenarios).sort());
  for (const id of Object.keys(v11.scenarios)) {
    assert.notEqual(current.scenarios[id].sections['league.players'], v11.scenarios[id].sections['league.players'], id + ': player stats move');
  }
});

test("S140 reserve-back retirement baseline preserves v12 byte-identical and moves at least one scenario", () => {
  const v12Bytes = fs.readFileSync(S139_V12_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v12Bytes).digest('hex'), '8e2a8e6b8c56256debc8d50bce24bff9a88a35278672169aef37aa5086112755');
  const v12 = JSON.parse(v12Bytes), current = JSON.parse(fs.readFileSync(S140_V13_GOLDEN_MASTER_FIXTURE));
  assert.deepEqual(Object.keys(current.scenarios).sort(), Object.keys(v12.scenarios).sort());
  // The change acts in the offseason, so a scenario that crosses one moves.
  const moved = Object.keys(v12.scenarios).filter((id) => current.scenarios[id].sections['league.players'] !== v12.scenarios[id].sections['league.players']);
  assert.ok(moved.length >= 1, 'at least one scenario crosses an offseason and moves');
});

test("S141 calibration baseline preserves v13 byte-identical and moves at least one scenario", () => {
  const v13Bytes = fs.readFileSync(S140_V13_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash('sha256').update(v13Bytes).digest('hex'), 'd3e1e34b8eac668824742793e8a45fc53528cbda833c0296bfa658d4a0142f1b');
  const v13 = JSON.parse(v13Bytes), current = JSON.parse(fs.readFileSync(S141_V14_GOLDEN_MASTER_FIXTURE));
  assert.deepEqual(Object.keys(current.scenarios).sort(), Object.keys(v13.scenarios).sort());
  // Scrambling changes inside games, so at least one scenario's players move.
  const moved = Object.keys(v13.scenarios).filter((id) => current.scenarios[id].sections['league.players'] !== v13.scenarios[id].sections['league.players']);
  assert.ok(moved.length >= 1, 'at least one scenario moves');
});

test("S144 market baseline preserves v14 and keeps the cap, rules and league settings", () => {
  const previousBytes = fs.readFileSync(S141_V14_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash("sha256").update(previousBytes).digest("hex"), "61e80ee97b9b04ee566f73c29791a8d5121008b08fc7eba41f6388ce48ec9c3a");
  const previous = JSON.parse(previousBytes);
  const current = JSON.parse(fs.readFileSync(S144_V15_GOLDEN_MASTER_FIXTURE));
  assert.deepEqual(Object.keys(current.scenarios).sort(), Object.keys(previous.scenarios).sort());
  for (const [id, oldScenario] of Object.entries(previous.scenarios)) {
    const next = current.scenarios[id];
    for (const key of ["league.capModel", "league.rulesModelVersion", "league.settings"]) {
      assert.equal(next.sections[key], oldScenario.sections[key], `${id} ${key}`);
    }
    assert.notEqual(next.sections["league.inboundTradeOffers"], oldScenario.sections["league.inboundTradeOffers"], `${id} offer history changes`);
    assert.notEqual(next.sections["league.gameArchive"], oldScenario.sections["league.gameArchive"], `${id} game trajectory changes`);
    assert.ok(next.sections["league.archivedDraftPicks"], `${id} has a digest for retained pick lineage`);
  }
});

test("S145 presentation baseline adds portrait and club identity facts while preserving the seeded football results", () => {
  const previousBytes = fs.readFileSync(S144_V15_GOLDEN_MASTER_FIXTURE);
  assert.equal(createHash("sha256").update(previousBytes).digest("hex"), "40a5807d24e56074aa8f06b5b865a5c532a44916f1059754e91ba17566634fe3");
  const previous = JSON.parse(previousBytes);
  const current = JSON.parse(fs.readFileSync(GOLDEN_MASTER_FIXTURE));
  const presentation = ["dashboard", "league.draftHistory", "league.pendingDraft", "league.players", "league.retiredPlayers"];
  const expectedChanges = Object.keys(previous.scenarios).flatMap(id => presentation.map(section => `${id}: ${section} changed`));
  assert.deepEqual(diffGoldenMaster(previous, current), expectedChanges);
  for (const [id, scenario] of Object.entries(previous.scenarios)) {
    assert.deepEqual(current.scenarios[id].summary, scenario.summary, id);
  }
});

test("the diff names changed, added and missing sections", () => {
  const base = { scenarios: { a: { sections: { x: "1", y: "2" } } } };
  assert.deepEqual(diffGoldenMaster(base, base), []);
  assert.deepEqual(diffGoldenMaster(base, { scenarios: { a: { sections: { x: "9", y: "2", z: "3" } } } }), ["a: x changed", "a: z added"]);
  assert.deepEqual(diffGoldenMaster(base, { scenarios: {} }), ["a: scenario missing"]);
  assert.deepEqual(diffGoldenMaster({ scenarios: {} }, base), ["a: unexpected scenario"],
    "deleting a fixture scenario must not turn an unverified career into a pass");
  assert.deepEqual(diffGoldenMaster(base, { scenarios: { ...base.scenarios, b: { sections: { x: "1" } } } }), ["b: unexpected scenario"]);
});
