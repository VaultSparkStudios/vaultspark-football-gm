import test from "node:test";
import assert from "node:assert/strict";

import { formatNote, parseArgs, readFeedback } from "../ops/read-feedback.mjs";

test("the feedback reader only ever selects, and binds every value", async () => {
  const queries = [];
  const pool = { async query(sql, params) { queries.push({ sql, params }); return { rows: [] }; } };
  await readFeedback(pool, { days: 7, category: null });
  await readFeedback(pool, { days: 30, category: "bug" });
  await readFeedback(pool, { days: 30, category: "bug", reference: "9007199254740999" });
  for (const { sql } of queries) {
    assert.match(sql, /^SELECT /);
    assert.doesNotMatch(sql, /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE)\b/i);
  }
  for (const { sql } of queries.slice(0, 2)) assert.match(sql, /LIMIT 500$/);
  assert.match(queries[2].sql, /feedback_id = \$3::bigint LIMIT 1$/);
  assert.deepEqual(queries[0].params, [7]);
  assert.deepEqual(queries[1].params, [30, "bug"]);
  assert.deepEqual(queries[2].params, [30, "bug", "9007199254740999"]);
});

test("arguments outside the retention window or the category shape are refused", () => {
  assert.deepEqual(parseArgs([]), { days: 7, category: null, reference: null, json: false });
  assert.deepEqual(parseArgs(["--days", "30", "--category", "idea", "--json"]), { days: 30, category: "idea", reference: null, json: true });
  assert.deepEqual(parseArgs(["--reference", "#9007199254740999"]), { days: 30, category: null, reference: "9007199254740999", json: false });
  for (const bad of [["--days", "0"], ["--days", "31"], ["--days", "x"], ["--category", "bug'; DROP"],
    ["--reference", "0"], ["--reference", "9223372036854775808"], ["--reference"], ["--all"]]) {
    assert.throws(() => parseArgs(bad), /./, bad.join(" "));
  }
});

test("a note prints on three lines with the context the game attached", () => {
  const text = formatNote({
    received_at: "2026-12-08T10:15:00Z", category: "confusing", rating: 2, reference: "1234",
    message: "Could not find\n the depth chart", context: { screen: "Free Agents", season: 2027, week: 3, viewport: "phone", theme: "dark", build: "abc123" }
  });
  assert.equal(text, "[2026-12-08 10:15] confusing · rated 2 · #1234\n  Could not find the depth chart\n  Free Agents · season 2027 · week 3 · phone · dark · abc123");
  assert.match(formatNote({ received_at: "2026-12-08T10:15:00Z", category: "praise", rating: null, message: "Great", context: null }), /no context$/);
});
