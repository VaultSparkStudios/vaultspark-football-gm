import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");

test("S137: no theme-following surface uses the fixed dark-console colours", () => {
  // These four were near-white text and near-black fills that ignored the
  // theme: white-on-white in the light theme. They are gone, not just unused.
  for (const token of ["--text", "--fg", "--bg2", "--bg3"]) {
    assert.doesNotMatch(css, new RegExp(`var\\(${token}[,)]`), `${token} is not read anywhere`);
    assert.doesNotMatch(css, new RegExp(`^\\s*${token}\\s*:`, "m"), `${token} is not declared`);
  }
});

test("S137: reduced motion is honoured for every animation, present and future", () => {
  const block = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(block, /\*, \*::before, \*::after/);
  assert.match(block, /animation-duration: 0\.01ms !important/);
  // Zero, not near-zero: a 0.01ms transition on * shows up in getAnimations()
  // for every element after any style change (failed portrait-lifetime-motion).
  assert.match(block, /transition-duration: 0s !important/);
  assert.doesNotMatch(block, /transition-duration: 0\.01ms/);
  assert.ok((css.match(/@keyframes/g) || []).length >= 9);
});

test("S137: light theme text on an inset panel is readable (the old fixed colour was 1.1:1)", () => {
  const light = css.slice(css.indexOf(':root[data-theme="light"], body[data-theme="light"] {'));
  const hex = (name) => light.match(new RegExp(`\\s${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
  const lum = (value) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  assert.ok(contrast(hex("--ink"), hex("--inset")) >= 7, "ink on inset");
  assert.ok(contrast(hex("--muted"), hex("--inset")) >= 4.5, "muted on inset");
  // NEGATIVE CONTROL: the removed fixed text colour on the same light panel.
  assert.ok(contrast("#e8ebf4", hex("--inset")) < 1.5);
});
