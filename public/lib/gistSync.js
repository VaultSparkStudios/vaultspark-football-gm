/**
 * GitHub Gist Save Sync
 *
 * Exports a compressed snapshot to a private GitHub Gist and imports it back.
 * No backend required — uses the GitHub REST API directly from the browser.
 * Authentication is via a user-provided Personal Access Token (gist scope only).
 *
 * Token is kept in memory/sessionStorage for this tab only and is never written
 * to persistent localStorage or transmitted to VaultSpark servers.
 *
 * Usage:
 *   exportToGist(snapshot, token)  → returns { gistId, url }
 *   importFromGist(gistId, token)  → returns { snapshot }
 *   listGists(token)               → returns [{ id, description, updatedAt }]
 */

const GIST_API = "https://api.github.com/gists";
const GIST_FILENAME = "vsfgm-save.json";
const INTEGRITY_FILENAME = "vsfgm-save.integrity.json";
const MAX_GIST_BYTES = 10_000_000;
const MAX_SNAPSHOT_BYTES = 64 * 1024 * 1024;
const MAX_METADATA_BYTES = 64 * 1024;
const CLOUD_FORMAT = "vsfgm-cloud-save-v1";
const METADATA_SCHEMA_VERSION = 2;

// ── Integrity stamp (S14) ─────────────────────────────────────────────────────
// Mirrors src/adapters/persistence/saveStoreShared.js — kept inline because
// gistSync is a dependency-free leaf module in the static Pages bundle.

function computeSnapshotChecksum(serialized) {
  const str = String(serialized);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function buildIntegrityStamp(serialized) {
  return { algo: "fnv1a32", checksum: computeSnapshotChecksum(serialized), length: String(serialized).length };
}

async function buildSyncMetadata(serialized, passphrase) {
  const supplied = typeof passphrase === "string" && passphrase.length > 0;
  const metadata = {
    schemaVersion: METADATA_SCHEMA_VERSION,
    purpose: "corruption-detection-with-optional-authentication",
    corruptionDetection: buildIntegrityStamp(serialized),
    authentication: null
  };
  if (!supplied) return metadata;
  const { buildPassphraseAuthentication } = await import("./gistAuthentication.js");
  metadata.authentication = await buildPassphraseAuthentication(serialized, passphrase);
  return metadata;
}

import { getSavedGistId, getSavedToken, saveGistId, saveToken } from "./gistCredentials.js";
export { getSavedGistId, getSavedToken, saveGistId, saveToken };
// ── Core Gist API ─────────────────────────────────────────────────────────────

async function gistRequest(method, path, token, body = null) {
  const resp = await fetch(`${GIST_API}${path}`, {
    method,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!resp.ok) {
    // observability-allow-silent: optional error-body parsing may fail; the primary HTTP error is always thrown below.
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.message || `GitHub API error ${resp.status}`);
  }
  return resp.json();
}

// ── Export ────────────────────────────────────────────────────────────────────

/**
 * Export a snapshot to a private GitHub Gist.
 * If a gistId is provided (or saved in localStorage), update that gist.
 * Otherwise create a new one.
 *
 * @param {object|string} snapshot — raw snapshot object or JSON string
 * @param {string}        token    — GitHub PAT with gist scope
 * @param {string}       [gistId]  — existing Gist ID to update (optional)
 * @param {{passphrase?: string}} [options] — optional local-only authentication passphrase
 * @returns {{ gistId: string, url: string }}
 */
// S136: the ID joins an API path that carries the token, so it must be one
// path segment ("../user/emails" is refused). A pasted gist address is cut to its ID.
export function normalizeGistId(value) {
  const text = String(value ?? "").trim();
  const id = /^https:\/\/gist\.github\.com\//i.test(text) ? text.split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() : text;
  if (!/^[\w-]{1,64}$/.test(id)) throw new Error("That is not a valid Gist ID.");
  return id;
}

export async function exportToGist(snapshot, token, gistId, { passphrase = "" } = {}) {
  if (!token) throw new Error("GitHub token is required. Set it in GM Profile → Cloud Save Sync.");
  const raw = typeof snapshot === "string" ? snapshot : JSON.stringify(snapshot);
  if (new Blob([raw]).size > MAX_SNAPSHOT_BYTES) throw new Error("Cloud Sync supports saves up to 64 MiB before compression. Use Export Save for a larger league; your local saves are unaffected.");
  const { encodeSnapshot, isEncodedSnapshot } = await import(new URL("../../src/adapters/persistence/snapshotCodec.js", import.meta.url));
  const encoded = await encodeSnapshot(JSON.parse(raw));
  const content = isEncodedSnapshot(encoded) ? JSON.stringify({ format: CLOUD_FORMAT, payload: encoded }) : raw;
  const size = (new Blob([content]).size / 1024).toFixed(0);
  if (new Blob([content]).size > MAX_GIST_BYTES) throw new Error("Cloud save exceeds 10 MB after compression. Use Export Save to transfer this league; your local saves are unaffected.");
  const metadata = await buildSyncMetadata(content, passphrase);

  const requestedId = gistId || getSavedGistId();
  const targetId = requestedId ? normalizeGistId(requestedId) : null;
  const description = `Franchise Architect: Football save — ${new Date().toISOString().slice(0, 10)} (${size} KB)`;
  const body = {
    description,
    public: false,
    files: {
      [GIST_FILENAME]: { content },
      // Versioned sidecar: FNV detects accidental corruption; optional HMAC
      // authenticates the content with a passphrase that never leaves the browser.
      [INTEGRITY_FILENAME]: { content: JSON.stringify(metadata) }
    }
  };

  let result;
  if (targetId) {
    result = await gistRequest("PATCH", `/${targetId}`, token, body);
  } else {
    result = await gistRequest("POST", "", token, body);
  }

  const id  = result.id;
  const url = result.html_url;
  saveGistId(id);
  return { gistId: id, url, protection: metadata.authentication ? "authenticated" : "corruption-checked" };
}

// ── Import ────────────────────────────────────────────────────────────────────

/**
 * Import a snapshot from a GitHub Gist.
 *
 * @param {string} gistId — Gist ID to fetch
 * @param {string} token  — GitHub PAT (or empty for public gists)
 * @param {{passphrase?: string}} [options] — optional local-only authentication passphrase
 * @returns {{ snapshot: object }}
 */
export async function importFromGist(gistId, token, { passphrase = "" } = {}) {
  if (!gistId) throw new Error("No Gist ID provided.");
  gistId = normalizeGistId(gistId);
  const { readGistFile, boundedText } = await import("./gistRead.js");
  const headers = {
    "Accept": "application/vnd.github+json"
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const resp = await fetch(`${GIST_API}/${gistId}`, { headers });
  if (!resp.ok) throw new Error(`Could not fetch Gist ${gistId}: HTTP ${resp.status}`);

  // Gist responses include file bodies; cap the envelope as well as each file.
  const data = JSON.parse(await boundedText(resp, 2 * MAX_GIST_BYTES + MAX_METADATA_BYTES, "Gist response"));
  const file = data.files?.[GIST_FILENAME];
  if (!file) throw new Error(`Gist does not contain a "${GIST_FILENAME}" file.`);

  const raw = await readGistFile(file, "cloud save");
  if (!raw) throw new Error("Could not read Gist file content.");

  // Verify the versioned sidecar when present. Legacy gists without one still
  // import with an explicit warning. An unkeyed checksum is only a corruption
  // check; only the optional passphrase-derived HMAC authenticates modifications.
  const integrityFile = data.files?.[INTEGRITY_FILENAME];
  let integrity = "legacy-unverified";
  if (integrityFile) {
    let metadata = null;
    try {
      const integrityRaw = await readGistFile(integrityFile, "integrity sidecar", MAX_METADATA_BYTES);
      metadata = integrityRaw ? JSON.parse(integrityRaw) : null;
    } catch {
      metadata = null;
    }
    if (!metadata) throw new Error("Cloud save verification metadata is present but unreadable.");
    const { verifySyncMetadata } = await import("./gistVerification.js");
    integrity = await verifySyncMetadata(raw, metadata, passphrase);
  } else if (typeof passphrase === "string" && passphrase.length > 0) {
    throw new Error("This legacy cloud save has no passphrase authentication metadata.");
  }

  const parsed = JSON.parse(raw);
  let snapshot = parsed;
  if (parsed?.format === CLOUD_FORMAT) {
    const { decodeSnapshot, isEncodedSnapshot } = await import(new URL("../../src/adapters/persistence/snapshotCodec.js", import.meta.url));
    if (!isEncodedSnapshot(parsed.payload)) throw new Error("Cloud save compression metadata is malformed.");
    snapshot = await decodeSnapshot(parsed.payload, { maxDecodedBytes: MAX_SNAPSHOT_BYTES });
  }
  return { snapshot, description: data.description, integrity };
}

// ── List user's VSFGM gists ───────────────────────────────────────────────────

export async function listGists(token) {
  if (!token) return [];
  const data = await gistRequest("GET", "?per_page=50", token);
  return data
    .filter((g) => g.files?.[GIST_FILENAME])
    .map((g) => ({
      id: g.id,
      description: g.description,
      url: g.html_url,
      updatedAt: g.updated_at
    }));
}
