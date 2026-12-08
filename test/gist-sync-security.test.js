import test, { after } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

/**
 * These tests replace `globalThis.fetch` with stubs. The runtime shard runs every
 * file in a single process (`--test-isolation=none`), so a stub left installed
 * leaks into every file that loads afterwards — it silently broke the live server
 * tests in test/server-routes.test.js, which need the real implementation.
 * Restoring it after this file's tests keeps the shared global honest.
 */
const REAL_FETCH = globalThis.fetch;
after(() => { globalThis.fetch = REAL_FETCH; });

// S136: the ID is concatenated into an API path that carries the player's token.
test('NEGATIVE CONTROL: a Gist ID that is not one path segment never reaches the network', async () => {
  const calls = [];
  globalThis.fetch = async url => { calls.push(String(url)); return Response.json({ files: {} }); };
  const gist = await import('../public/lib/gistSync.js');
  for (const hostile of ['../user/emails', 'abc/../../user', 'abc?per_page=100', 'abc#x', 'a b', 'https://evil.example/abc123']) {
    await assert.rejects(() => gist.importFromGist(hostile, 'token'), /not a valid Gist ID/, hostile);
    await assert.rejects(() => gist.exportToGist({ league: {} }, 'token', hostile), /not a valid Gist ID/, hostile);
  }
  assert.deepEqual(calls, [], 'the token was sent nowhere');
  assert.equal(gist.normalizeGistId(' https://gist.github.com/someone/abc123def456/ '), 'abc123def456');
  assert.equal(gist.normalizeGistId('0123456789abcdef'), '0123456789abcdef');
});

test('truncated inline content is replaced by the complete raw file, never parsed as a save', async () => {
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(String(url));
    if (String(url).endsWith('/truncated')) return Response.json({ files: {
      'vsfgm-save.json': { content: '{"league":', truncated: true, raw_url: 'https://raw.example/complete' }
    } });
    return new Response('{"league":{"year":2080}}');
  };
  const result = await (await freshModule('truncated')).importFromGist('truncated','');
  assert.equal(result.snapshot.league.year, 2080);
  assert.deepEqual(calls, ['https://api.github.com/gists/truncated','https://raw.example/complete']);
  globalThis.fetch = async () => Response.json({ files: { 'vsfgm-save.json': { content: '{}', truncated: true } } });
  await assert.rejects(() => import('../public/lib/gistSync.js').then(g => g.importFromGist('no-raw','')), /truncated/);
});

test('oversized raw streams cancel before reading the remaining body', async () => {
  let cancelled = false, pulls = 0;
  globalThis.fetch = async url => {
    if (String(url).includes('api.github.com')) return Response.json({ files: {
      'vsfgm-save.json': { truncated: true, raw_url: 'https://raw.example/oversize' }
    } });
    return new Response(new ReadableStream({
      pull(controller) { pulls++; controller.enqueue(new Uint8Array(6_000_000)); },
      cancel() { cancelled = true; }
    }));
  };
  await assert.rejects(() => freshModule('oversized-stream').then(g => g.importFromGist('oversize','')), /too large/);
  assert.equal(cancelled,true);
  assert.ok(pulls <= 3, 'must not consume an unbounded response');
});

test('a save larger than the raw cloud limit round-trips with integrity and passphrase authentication', async t => {
  globalThis.localStorage = storage(); globalThis.sessionStorage = storage();
  const snapshot = { league: { year: 2041 }, players: Array.from({length:8000},(_,id)=>({id,history:'football '.repeat(160)})) };
  const original = JSON.stringify(snapshot);
  assert.ok(new Blob([original]).size > 10_000_000);
  let exported;
  globalThis.fetch = async (_url, init) => { exported=JSON.parse(init.body);return Response.json({id:'compressed',html_url:'https://gist.example/compressed'}); };
  const gist=await freshModule('compressed');
  const priorId = gist.getSavedGistId();
  t.after(() => gist.saveGistId(priorId));
  const passphrase='a sufficiently long test passphrase';
  await gist.exportToGist(original,'token',null,{passphrase});
  const content=exported.files['vsfgm-save.json'].content;
  assert.ok(new Blob([content]).size < 10_000_000);
  assert.equal(exported.files['vsfgm-save.integrity.json'].content.includes(passphrase),false);
  globalThis.fetch=async()=>Response.json({files:exported.files});
  const imported=await gist.importFromGist('compressed','',{passphrase});
  assert.equal(imported.integrity,'authenticated');
  assert.equal(JSON.stringify(imported.snapshot),original);
  exported.files['vsfgm-save.json'].content=content.replace('vsfgz2:', 'vsfgz1:');
  await assert.rejects(()=>gist.importFromGist('compressed','',{passphrase}), /corruption check/);
});

test('decompression and layout expansion enforce independent decoded limits', async () => {
  const {encodeSnapshot,decodeSnapshot}=await import('../src/adapters/persistence/snapshotCodec.js');
  const encoded=await encodeSnapshot({history:'x'.repeat(50000)});
  await assert.rejects(()=>decodeSnapshot(encoded,{maxDecodedBytes:4096}),/limit/);
  const {unpackJsonLayouts}=await import('../src/adapters/persistence/jsonLayouts.js');
  const hugeKey='k'.repeat(10000);
  const packed={format:'json-layouts-v1',layouts:[[hugeKey]],data:[0,...Array.from({length:100},()=>[1,null])]};
  assert.throws(()=>unpackJsonLayouts(packed,{maxBytes:50000}), /expands beyond/);
});


function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) { return data.get(String(key)) ?? null; },
    setItem(key, value) { data.set(String(key), String(value)); },
    removeItem(key) { data.delete(String(key)); },
    has(key) { return data.has(String(key)); }
  };
}

async function freshModule(label) {
  const url = pathToFileURL(path.resolve("public/lib/gistSync.js"));
  url.searchParams.set("case", label);
  return import(url.href);
}

test("legacy persistent token migrates into tab storage and is deleted", async () => {
  const local = storage({ vsfgm_gist_token: "legacy-secret" });
  const session = storage();
  globalThis.localStorage = local;
  globalThis.sessionStorage = session;
  const gist = await freshModule("migration");
  assert.equal(gist.getSavedToken(), "legacy-secret");
  assert.equal(local.getItem("vsfgm_gist_token"), null);
  assert.equal(session.getItem("vsfgm_gist_token"), "legacy-secret");
});

test("token custody is tab-scoped and masked display text cannot corrupt it", async () => {
  const local = storage();
  const session = storage();
  globalThis.localStorage = local;
  globalThis.sessionStorage = session;
  const gist = await freshModule("custody");
  assert.deepEqual(gist.saveToken("github-token-value"), { ok: true, stored: true, scope: "tab-session" });
  assert.equal(gist.getSavedToken(), "github-token-value");
  assert.equal(local.getItem("vsfgm_gist_token"), null);
  assert.equal(session.getItem("vsfgm_gist_token"), "github-token-value");
  assert.equal(gist.saveToken("••••••••••••••••1234").ok, false);
  assert.equal(gist.getSavedToken(), "github-token-value");
});

test("Gist import prefers bounded inline content without an unnecessary raw fetch", async () => {
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({
      description: "inline save",
      files: { "vsfgm-save.json": { content: JSON.stringify({ league: { year: 2032 } }) } }
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const gist = await freshModule("inline");
  const result = await gist.importFromGist("abc123", "");
  assert.equal(result.snapshot.league.year, 2032);
  assert.deepEqual(calls, ["https://api.github.com/gists/abc123"]);
});

test("remote integrity sidecars are fetched and corrupt cloud saves are rejected", async () => {
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value === "https://api.github.com/gists/remote") {
      return new Response(JSON.stringify({
        files: {
          "vsfgm-save.json": { raw_url: "https://raw.example/save" },
          "vsfgm-save.integrity.json": { raw_url: "https://raw.example/integrity" }
        }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (value === "https://raw.example/save") {
      return new Response(JSON.stringify({ league: { year: 2040 } }), { status: 200 });
    }
    if (value === "https://raw.example/integrity") {
      return new Response(JSON.stringify({ algo: "fnv1a32", checksum: "deadbeef", length: 1 }), { status: 200 });
    }
    return new Response("", { status: 404 });
  };
  const gist = await freshModule("remote-integrity");
  await assert.rejects(() => gist.importFromGist("remote", "token"), /failed its corruption check/);
});

// ── S62: remote-import integrity fails closed, in parity with the canonical store ──

import {
  buildIntegrityStamp,
  verifyIntegrityStamp as storeVerify
} from "../src/adapters/persistence/saveStoreShared.js";

function gistFetchFor(save, sidecar) {
  return async (url) => {
    const value = String(url);
    if (value === "https://api.github.com/gists/parity") {
      const files = { "vsfgm-save.json": { content: save } };
      if (sidecar !== undefined) {
        files["vsfgm-save.integrity.json"] = { content: sidecar };
      }
      return new Response(JSON.stringify({ files }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
    return new Response("", { status: 404 });
  };
}

const PARITY_SAVE = JSON.stringify({ league: { year: 2051 } });

test("legacy Gist checksum verdicts stay in parity with the canonical fail-closed store", async () => {
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();

  const validStamp = buildIntegrityStamp(PARITY_SAVE);
  const forgedAlgo = { ...validStamp, algo: "totally-legit" };
  const corrupt = { ...validStamp, checksum: "00000000" };

  // Canonical store verdicts (the contract gistSync claims to mirror).
  assert.equal(storeVerify(PARITY_SAVE, null), true, "store: absent stamp = legacy accept");
  assert.equal(storeVerify(PARITY_SAVE, validStamp), true, "store: valid stamp verifies");
  assert.equal(storeVerify(PARITY_SAVE, forgedAlgo), false, "store: unknown algo fails closed");
  assert.equal(storeVerify(PARITY_SAVE, corrupt), false, "store: checksum mismatch fails closed");

  // gistSync verdicts, exercised through the real import gate.
  globalThis.fetch = gistFetchFor(PARITY_SAVE, JSON.stringify(validStamp));
  const verified = await (await freshModule("parity-valid")).importFromGist("parity", "");
  assert.equal(verified.integrity, "corruption-checked");

  globalThis.fetch = gistFetchFor(PARITY_SAVE, undefined);
  const legacy = await (await freshModule("parity-legacy")).importFromGist("parity", "");
  assert.equal(legacy.integrity, "legacy-unverified");

  globalThis.fetch = gistFetchFor(PARITY_SAVE, JSON.stringify(forgedAlgo));
  await assert.rejects(
    () => freshModule("parity-forged").then((m) => m.importFromGist("parity", "")),
    /unsupported or malformed verification metadata/,
    "forged algo must reject, not bypass"
  );

  globalThis.fetch = gistFetchFor(PARITY_SAVE, JSON.stringify(corrupt));
  await assert.rejects(
    () => freshModule("parity-corrupt").then((m) => m.importFromGist("parity", "")),
    /failed its corruption check/
  );

  globalThis.fetch = gistFetchFor(PARITY_SAVE, "{not json");
  await assert.rejects(
    () => freshModule("parity-unreadable").then((m) => m.importFromGist("parity", "")),
    /present but unreadable/,
    "a present-but-unreadable sidecar is corruption evidence, never absence"
  );
});

test("versioned passphrase metadata authenticates content without storing the passphrase", async () => {
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  const passphrase = "correct horse battery staple";
  let exportedBody = null;
  globalThis.fetch = async (url, init = {}) => {
    assert.equal(String(url), "https://api.github.com/gists");
    assert.equal(init.method, "POST");
    exportedBody = JSON.parse(init.body);
    return new Response(JSON.stringify({ id: "authenticated", html_url: "https://gist.example/authenticated" }), {
      status: 201,
      headers: { "content-type": "application/json" }
    });
  };

  const gist = await freshModule("authenticated-export");
  const exported = await gist.exportToGist({ league: { year: 2060 } }, "github-token", undefined, { passphrase });
  assert.equal(exported.protection, "authenticated");
  const save = exportedBody.files["vsfgm-save.json"].content;
  const metadata = JSON.parse(exportedBody.files["vsfgm-save.integrity.json"].content);
  assert.equal(metadata.schemaVersion, 2);
  assert.equal(metadata.corruptionDetection.algo, "fnv1a32");
  assert.equal(metadata.authentication.scheme, "pbkdf2-hmac-sha256");
  assert.equal(metadata.authentication.kdf.hash, "SHA-256");
  assert.ok(metadata.authentication.kdf.iterations >= 100_000);
  assert.equal(JSON.stringify(exportedBody).includes(passphrase), false, "passphrase must never enter the Gist payload");
  assert.equal(JSON.stringify(exportedBody).includes("github-token"), false, "token must never enter the Gist payload");

  const responseFor = (content, sidecar) => async () => new Response(JSON.stringify({
    description: "authenticated save",
    files: {
      "vsfgm-save.json": { content },
      "vsfgm-save.integrity.json": { content: JSON.stringify(sidecar) }
    }
  }), { status: 200, headers: { "content-type": "application/json" } });

  globalThis.fetch = responseFor(save, metadata);
  const imported = await gist.importFromGist("authenticated", "", { passphrase });
  assert.equal(imported.integrity, "authenticated");
  assert.equal(imported.snapshot.league.year, 2060);

  globalThis.fetch = responseFor(save, metadata);
  await assert.rejects(
    () => gist.importFromGist("authenticated", "", { passphrase: "this is the wrong passphrase" }),
    /authentication failed/
  );

  const tamperedSave = JSON.stringify({ league: { year: 1900 } });
  const tamperedMetadata = {
    ...metadata,
    corruptionDetection: buildIntegrityStamp(tamperedSave)
  };
  globalThis.fetch = responseFor(tamperedSave, tamperedMetadata);
  await assert.rejects(
    () => gist.importFromGist("authenticated", "", { passphrase }),
    /authentication failed/,
    "recomputing the public checksum cannot forge the passphrase HMAC"
  );
});

test("versioned checksum-only exports remain explicit non-authenticated imports", async () => {
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  let exportedBody = null;
  globalThis.fetch = async (_url, init = {}) => {
    exportedBody = JSON.parse(init.body);
    return new Response(JSON.stringify({ id: "checksum", html_url: "https://gist.example/checksum" }), {
      status: 201,
      headers: { "content-type": "application/json" }
    });
  };
  const gist = await freshModule("checksum-export");
  const exported = await gist.exportToGist({ league: { year: 2061 } }, "token");
  assert.equal(exported.protection, "corruption-checked");
  const metadata = JSON.parse(exportedBody.files["vsfgm-save.integrity.json"].content);
  assert.equal(metadata.schemaVersion, 2);
  assert.equal(metadata.authentication, null);

  globalThis.fetch = async () => new Response(JSON.stringify({ files: exportedBody.files }), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
  const imported = await gist.importFromGist("checksum", "");
  assert.equal(imported.integrity, "corruption-checked");
  await assert.rejects(
    () => gist.importFromGist("checksum", "", { passphrase: "a passphrase that was not used" }),
    /not exported with passphrase authentication/
  );
});
