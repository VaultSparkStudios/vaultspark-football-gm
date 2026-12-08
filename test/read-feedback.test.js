import test from "node:test";
import assert from "node:assert/strict";

import { formatNote, parseArgs, readFeedback } from "../ops/read-feedback.mjs";

test("the feedback reader only ever selects, and binds every value", async () => {
  const queries = [];
  const pool = { async query(sql, params) { queries.push({ sql, params }); return { rows: [] }; } };
  await readFeedback(pool, { days: 7, category: null });
  await readFeedback(pool, { days: 30, category: "bug" });
  for (const { sql } of queries) {
    assert.match(sql, /^SELECT /);
    assert.doesNotMatch(sql, /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE)\b/i);
    assert.match(sql, /LIMIT 500$/);
  }
  assert.deepEqual(queries[0].params, [7]);
  assert.deepEqual(queries[1].params, [30, "bug"]);
});

test("arguments outside the retention window or the category shape are refused", () => {
  assert.deepEqual(parseArgs([]), { days: 7, category: null, json: false });
  assert.deepEqual(parseArgs(["--days", "30", "--category", "idea", "--json"]), { days: 30, category: "idea", json: true });
  for (const bad of [["--days", "0"], ["--days", "31"], ["--days", "x"], ["--category", "bug'; DROP"], ["--all"]]) {
    assert.throws(() => parseArgs(bad), /./, bad.join(" "));
  }
});

test("a note prints on three lines with the context the game attached", () => {
  const text = formatNote({
    received_at: "2026-12-08T10:15:00Z", category: "confusing", rating: 2,
    message: "Could not find\n the depth chart", context: { screen: "Free Agents", season: 2027, week: 3, viewport: "phone", theme: "dark", build: "abc123" }
  });
  assert.equal(text, "[2026-12-08 10:15] confusing · rated 2\n  Could not find the depth chart\n  Free Agents · season 2027 · week 3 · phone · dark · abc123");
  assert.match(formatNote({ received_at: "2026-12-08T10:15:00Z", category: "praise", rating: null, message: "Great", context: null }), /no context$/);
});
