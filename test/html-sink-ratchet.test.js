import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

// S136. The game writes markup with innerHTML in many places, and a sampled
// review found every player-controlled string (team and player names, challenge
// names from the URL, imported saves) escaped before it reached one. Nothing
// stopped the next write from skipping that step. This is a ratchet, not a
// proof: it cannot tell an escaped write from an unescaped one, so it makes a
// new sink a deliberate act. Raising the ceiling means you have checked that
// every value interpolated into the new markup passes through escapeHtml (or is
// a constant), and said so in the commit.
const HTML_SINK_CEILING = Number(fs.readFileSync(path.join(publicDir, "..", "test", "fixtures", "html-sink-ceiling.txt"), "utf8").trim());
const SINK = /\.(?:innerHTML|outerHTML)\s*\+?=(?!=)|\.insertAdjacentHTML\s*\(/g;

function collect(dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(full, found);
    else if (entry.name.endsWith(".js")) found.push(full);
  }
  return found;
}

export function countHtmlSinks(source) {
  return (String(source).match(SINK) || []).length;
}

test("the sink pattern counts writes and ignores reads and comparisons", () => {
  assert.equal(countHtmlSinks('a.innerHTML = x; b.innerHTML += y; c.insertAdjacentHTML("beforeend", z); d.outerHTML = w;'), 4);
  assert.equal(countHtmlSinks('if (a.innerHTML === "") return; const t = b.innerHTML; c.textContent = t;'), 0);
});

test("NEGATIVE CONTROL: no new HTML sink ships without the ceiling being raised on purpose", () => {
  const total = collect(publicDir).reduce((sum, file) => sum + countHtmlSinks(fs.readFileSync(file, "utf8")), 0);
  assert.ok(
    total <= HTML_SINK_CEILING,
    `public/ has ${total} HTML sinks; the ceiling is ${HTML_SINK_CEILING}. Check the new write escapes every interpolated value, then raise test/fixtures/html-sink-ceiling.txt.`
  );
  assert.ok(total >= HTML_SINK_CEILING - 25, `the ceiling (${HTML_SINK_CEILING}) has drifted far above the real count (${total}); lower it so it still bites.`);
});
