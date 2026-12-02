// Bounded remote-file reads are loaded only for a cloud import.
const MAX_GIST_BYTES = 10_000_000;

export async function boundedText(response, limit, label) {
  const declared = Number(response.headers?.get?.("content-length"));
  if (declared > limit) {
    await response.body?.cancel?.();
    throw new Error(`${label} is too large. Your local saves are unaffected.`);
  }
  if (!response.body?.getReader) {
    // A real Fetch response has a stream. Refuse an unbounded fallback.
    throw new Error(`Could not safely read ${label}. Your local saves are unaffected.`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new Error(`${label} is too large. Your local saves are unaffected.`);
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return chunks.join("");
  } finally { reader.releaseLock(); }
}

export async function readGistFile(file, label, limit = MAX_GIST_BYTES) {
  if (!file) return null;
  if (Number(file.size) > limit) throw new Error(`${label} is too large. Your local saves are unaffected.`);
  // GitHub includes a prefix in content for truncated files: it is never a save.
  if (!file.truncated && typeof file.content === "string") {
    if (new Blob([file.content]).size > limit) throw new Error(`${label} is too large. Your local saves are unaffected.`);
    return file.content;
  }
  if (!file.raw_url) {
    if (file.truncated) throw new Error(`${label} is truncated and has no download URL. Your local saves are unaffected.`);
    return null;
  }
  const response = await fetch(file.raw_url, { headers: { Accept: "application/vnd.github.raw+json" } });
  if (!response.ok) throw new Error(`Could not fetch ${label}: HTTP ${response.status}`);
  return boundedText(response, limit, label);
}
