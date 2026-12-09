import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// The stylesheet grew sixteen different widths, several a few pixels apart
// (600/620/640, 700/720, 520/560). Each pair was a place where two parts of
// one screen changed layout at different window sizes. Four "stack into one
// column" widths were snapped up to their neighbour, and this list is now the
// scale: a new rule picks a width from it or argues for a new step here.
export const BREAKPOINT_SCALE = [420, 430, 480, 560, 640, 720, 760, 800, 899, 900, 980, 1100];

const css = fs.readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");
const used = [...css.matchAll(/@media[^{]*\((?:max|min)-width:\s*(\d+)px\)/g)].map((match) => Number(match[1]));

test("every width in the stylesheet is a step on the scale", () => {
  assert.ok(used.length >= 40, "negative control: the reader finds the stylesheet's media queries");
  const off = [...new Set(used.filter((width) => !BREAKPOINT_SCALE.includes(width)))];
  assert.deepEqual(off, [], `widths off the scale: ${off.join(", ")}`);
});

test("the scale carries no unused step", () => {
  const unused = BREAKPOINT_SCALE.filter((width) => !used.includes(width));
  assert.deepEqual(unused, []);
});

test("the retired near-duplicates stay retired", () => {
  for (const width of [520, 600, 620, 700]) assert.ok(!used.includes(width), `${width}px is back`);
});

test("the game page carries no style attributes", () => {
  const html = fs.readFileSync(new URL("../public/game.html", import.meta.url), "utf8");
  assert.equal((html.match(/\sstyle="/g) || []).length, 0);
  assert.match(html, /class="[^"]*\bu-mt-10\b/, "negative control: the helpers that replaced them are in use");
  for (const helper of ["u-mt-10", "u-muted", "u-footnote", "u-between"]) assert.match(css, new RegExp(`\\.${helper} \\{`), `${helper} is defined`);
  assert.doesNotMatch(css, /\.u-footnote \{[^}]*#[0-9a-f]{3,6}/i, "the footnote follows the theme");
});
