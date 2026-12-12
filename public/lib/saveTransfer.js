/**
 * saveTransfer.js — move a league to another device with a one-time code.
 *
 * Loaded on demand from the Saves panel, never at boot. The league is
 * compressed and encrypted in this browser with a key made from the code, then
 * the encrypted bytes are sent to the community service. Collection is allowed
 * for one hour and deletes the stored copy. The service is sent
 * an identifier derived from the code, never the code or the key, so it cannot
 * read the save. No account and no browser identifier is involved.
 *
 * The pure parts (code, identifier, encrypt, decrypt) take their inputs as
 * arguments so they can be tested without a page.
 */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ"; // no 0/O, 1/I/L or U
const CODE_LENGTH = 12;
const FORMAT = new Uint8Array([0x46, 0x41, 0x54, 0x31]); // "FAT1"
const KDF_ITERATIONS = 150_000;
const TRANSFER_REQUEST_TIMEOUT_MS = 90_000;
const INVALID_CODE_MESSAGE = "A transfer code is 12 letters and numbers, such as K7QM-2XHD-9RTB.";
const INTERRUPTED_COLLECTION_MESSAGE = "The download did not finish. Make a new code on the sending device or move the league with Export Snapshot.";
const RETRY_COLLECTION_MESSAGE = "Keep this page open to retry the import without collecting the league again.";
export const SAVE_TRANSFER_MAX_BYTES = 12 * 1024 * 1024;
const encoder = new TextEncoder();
let collectedTransfer = null;

/** A new code such as "K7QM-2XHD-9RTB". `random` fills a Uint8Array. */
export function newTransferCode(random = (bytes) => crypto.getRandomValues(bytes)) {
  let code = "";
  // Rejection sampling: 240 is the largest multiple of 30 below 256.
  while (code.length < CODE_LENGTH) {
    const bytes = random(new Uint8Array(16));
    for (const byte of bytes) if (byte < 240 && code.length < CODE_LENGTH) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return code.match(/.{4}/g).join("-");
}

/** The 12 code characters from whatever a person typed, or null. */
export function normalizeTransferCode(input) {
  const text = String(input || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (text.length !== CODE_LENGTH || [...text].some((char) => !CODE_ALPHABET.includes(char))) return null;
  return text;
}

async function sha256Hex(text) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** What the service is told: 32 hex characters that do not reveal the code. */
export async function transferIdFor(code) {
  return (await sha256Hex(`fa-transfer-id:v1:${code}`)).slice(0, 32);
}

async function transferKey(code) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(code), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode("fa-transfer-key:v1"), iterations: KDF_ITERATIONS },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}

async function pipeBytes(bytes, stream) {
  const piped = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}

/** Compress and encrypt a snapshot object under a normalized code. */
export async function sealSnapshot(snapshot, code) {
  const packed = await pipeBytes(encoder.encode(JSON.stringify(snapshot)), new CompressionStream("gzip"));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await transferKey(code), packed));
  const out = new Uint8Array(FORMAT.length + iv.length + sealed.length);
  out.set(FORMAT, 0); out.set(iv, FORMAT.length); out.set(sealed, FORMAT.length + iv.length);
  return out;
}

/** The reverse. Throws a plain-language error when the bytes do not open. */
export async function openSnapshot(bytes, code) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (data.length < FORMAT.length + 12 + 16 || FORMAT.some((byte, index) => data[index] !== byte)) throw new Error("That transfer is not a save from this game.");
  let packed;
  try {
    packed = await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.slice(FORMAT.length, FORMAT.length + 12) }, await transferKey(code), data.slice(FORMAT.length + 12));
  } catch { throw new Error("The save could not be opened with that code."); }
  const text = new TextDecoder().decode(await pipeBytes(packed, new DecompressionStream("gzip")));
  return JSON.parse(text);
}

function transferUrl(endpoint, id) {
  return `${String(endpoint).replace(/\/+$/, "")}/transfer/${id}`;
}

async function failure(response, fallback) {
  try { return new Error((await response.json())?.error || fallback); } catch { return new Error(fallback); }
}

/** Upload a snapshot. Returns { code, expiresAt }. */
export async function sendSnapshot(snapshot, { endpoint, fetchImpl = fetch } = {}) {
  const code = normalizeTransferCode(newTransferCode());
  const sealed = await sealSnapshot(snapshot, code);
  if (sealed.length > SAVE_TRANSFER_MAX_BYTES) throw new Error(`This league is too large to transfer (${Math.ceil(sealed.length / (1024 * 1024))} MB; the limit is ${SAVE_TRANSFER_MAX_BYTES / (1024 * 1024)} MB). Use Export Snapshot and move the file instead.`);
  const response = await fetchImpl(transferUrl(endpoint, await transferIdFor(code)), {
    method: "POST", mode: "cors", credentials: "omit",
    headers: { "Content-Type": "application/octet-stream" }, body: sealed,
    signal: AbortSignal.timeout(TRANSFER_REQUEST_TIMEOUT_MS)
  });
  if (!response.ok) throw await failure(response, "The transfer service could not be reached. Nothing was sent; use Export Snapshot instead.");
  const result = await response.json();
  return { code: code.match(/.{4}/g).join("-"), expiresAt: result.expiresAt || null };
}

/** Download and open the snapshot waiting under a typed code. */
export async function receiveSnapshot(input, { endpoint, fetchImpl = fetch } = {}) {
  const code = normalizeTransferCode(input);
  if (!code) throw new Error(INVALID_CODE_MESSAGE);
  const url = transferUrl(endpoint, await transferIdFor(code));
  const response = await fetchImpl(url, {
    mode: "cors", credentials: "omit", signal: AbortSignal.timeout(TRANSFER_REQUEST_TIMEOUT_MS)
  }).catch((cause) => { throw new Error(INTERRUPTED_COLLECTION_MESSAGE, { cause }); });
  if (!response.ok) throw await failure(response, "The transfer service could not be reached.");
  const bytes = await response.arrayBuffer().catch((cause) => { throw new Error(INTERRUPTED_COLLECTION_MESSAGE, { cause }); });
  return openSnapshot(new Uint8Array(bytes), code);
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "text") node.textContent = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

/**
 * Draw the transfer panel under the save list. `deps` supplies the game's own
 * calls: { api, runAction, afterImport, endpoint }.
 */
export function openSaveTransfer({ api, runAction, afterImport, endpoint }) {
  const existing = document.getElementById("saveTransferPanel");
  if (existing) { existing.remove(); return; }
  const status = el("p", { class: "small", id: "saveTransferStatus", role: "status", "aria-live": "polite" });
  const codeOut = el("output", { id: "saveTransferCode", dataset: { testid: "save-transfer-code" }, class: "speedrun-stat" });
  const sendBtn = el("button", { id: "saveTransferSendBtn", type: "button", dataset: { testid: "save-transfer-send" }, text: "Send This League" });
  const input = el("input", { id: "saveTransferCodeInput", type: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: "20", placeholder: "K7QM-2XHD-9RTB", "aria-label": "Transfer code" });
  const receiveBtn = el("button", { id: "saveTransferReceiveBtn", type: "button", "aria-expanded": "false", "aria-controls": "saveTransferConfirmation", dataset: { testid: "save-transfer-receive" }, text: "Receive a League" });
  const confirmBtn = el("button", { id: "saveTransferConfirmBtn", type: "button", "aria-describedby": "saveTransferReplacementWarning", text: "Replace League" });
  const cancelBtn = el("button", { id: "saveTransferCancelBtn", type: "button", "aria-describedby": "saveTransferReplacementWarning", text: "Cancel" });
  const warning = el("p", { id: "saveTransferReplacementWarning", class: "small" });
  const confirmation = el("div", { id: "saveTransferConfirmation", hidden: "", role: "group", "aria-labelledby": "saveTransferReplacementTitle" }, [
    el("h4", { id: "saveTransferReplacementTitle", text: "Replace the open league?" }),
    warning,
    el("div", { class: "row" }, [cancelBtn, confirmBtn])
  ]);
  const panel = el("div", { class: "panel u-mt-16", id: "saveTransferPanel" }, [
    el("h3", { text: "Move to Another Device" }),
    el("p", { class: "small", text: "Send this league from here, then type the code on the other device within an hour. The league is encrypted in your browser before it leaves; the code is the only key, it works once, and the copy is deleted when it is collected. No account is needed." }),
    el("div", { class: "row" }, [sendBtn, codeOut]),
    el("div", { class: "row" }, [el("label", { text: "Code from the other device " }, [input]), receiveBtn]),
    confirmation,
    status
  ]);
  const action = {
    key: "save-transfer",
    controls: ["saveTransferBtn", sendBtn.id, input.id, receiveBtn.id, confirmBtn.id, cancelBtn.id]
  };
  const receiveAction = {
    ...action,
    controls: [...action.controls, "loadBtn", "importSnapshotBtn", "snapshotImportInput", "gistImportBtn"]
  };
  let pendingCode = null;
  const pendingTransfer = () => collectedTransfer?.endpoint === endpoint ? collectedTransfer : null;
  if (pendingTransfer()) {
    input.value = pendingTransfer().code;
    status.textContent = `The incoming league is ready to import. ${RETRY_COLLECTION_MESSAGE}`;
  }
  function dismissConfirmation() {
    pendingCode = null;
    confirmation.hidden = true;
    receiveBtn.setAttribute("aria-expanded", "false");
  }
  sendBtn.addEventListener("click", () => {
    dismissConfirmation();
    runAction(async () => {
      const payload = await api("/api/snapshot/export");
      const sent = await sendSnapshot(payload.snapshot, { endpoint });
      codeOut.textContent = sent.code;
      status.textContent = "Type this code on the other device: GM Profile, Saves and Backups, Move to Another Device. It works once and lasts an hour.";
    }, "Encrypting and sending this league...", action);
  });
  input.addEventListener("input", () => {
    status.textContent = "";
    input.removeAttribute("aria-invalid");
    dismissConfirmation();
  });
  receiveBtn.addEventListener("click", () => {
    pendingCode = normalizeTransferCode(input.value);
    if (!pendingCode) {
      input.setAttribute("aria-invalid", "true");
      status.textContent = INVALID_CODE_MESSAGE;
      input.focus();
      return;
    }
    status.textContent = "";
    warning.textContent = pendingTransfer()?.code === pendingCode
      ? "We'll back up your open league and switch to the league already downloaded in this tab."
      : "We'll back up your open league, use this one-time code, and switch to the incoming league. Cancel to leave the two leagues as they are.";
    confirmation.hidden = false;
    receiveBtn.setAttribute("aria-expanded", "true");
    cancelBtn.focus();
  });
  cancelBtn.addEventListener("click", () => {
    dismissConfirmation();
    receiveBtn.focus();
  });
  confirmBtn.addEventListener("click", async () => {
    const code = pendingCode;
    if (!code) return;
    dismissConfirmation();
    status.textContent = "Backing up the open league...";
    const result = await runAction(async () => {
      if (pendingTransfer()?.code !== code) {
        await api("/api/backups/before-transfer", { method: "POST" });
        status.textContent = "Collecting the league...";
        const snapshot = await receiveSnapshot(code, { endpoint });
        collectedTransfer = { code, snapshot, endpoint };
      }
      const imported = await api("/api/snapshot/import", { method: "POST", body: { snapshot: collectedTransfer.snapshot, beforeTransfer: true } });
      collectedTransfer = null;
      input.value = "";
      status.textContent = "League received. Find your previous league under Main Menu → Saved Leagues → Auto Backups.";
      await afterImport(imported);
    }, "Backing up the open league...", receiveAction);
    if (result?.actionStatus === "failed" && input.value) {
      status.textContent = pendingTransfer()?.code === code ? `${result.error.message} ${RETRY_COLLECTION_MESSAGE}` : result.error.message;
    }
    if (document.activeElement === document.body) receiveBtn.focus();
  });
  document.getElementById("saveListText")?.insertAdjacentElement("afterend", panel);
}
