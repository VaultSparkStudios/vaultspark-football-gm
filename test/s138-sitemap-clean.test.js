import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cleanSitemap } from "../scripts/lib/sitemap-clean.mjs";

const source = fs.readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");

test("the built sitemap lists the address the host serves, not one that redirects", () => {
  assert.match(source, /about\.html<\/loc>/, "the source keeps the file name its lastmod is derived from");
  const built = cleanSitemap(source);
  assert.doesNotMatch(built, /\.html<\/loc>/);
  assert.match(built, /<loc>https:\/\/playfranchisearchitect\.com\/about<\/loc><lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.match(built, /<loc>https:\/\/playfranchisearchitect\.com\/<\/loc>/, "the root entry is untouched");
});

test("machine-readable files are not offered as pages", () => {
  assert.match(source, /agents\.json<\/loc>/, "negative control: the source does list them");
  const built = cleanSitemap(source);
  assert.doesNotMatch(built, /\.(json|txt)<\/loc>/);
  const count = (xml) => (xml.match(/<url>/g) || []).length;
  assert.equal(count(source) - count(built), (source.match(/\.(json|txt)<\/loc>/g) || []).length, "only those entries are removed");
  assert.equal((built.match(/<url>/g) || []).length, (built.match(/<\/url>/g) || []).length);
});

test("the installed app keeps its identity", () => {
  const manifest = JSON.parse(fs.readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));
  // Without an id the browser uses start_url as the identity. Declaring the
  // same value pins it, so a later start_url change cannot orphan an install.
  assert.equal(manifest.id, manifest.start_url);
});
