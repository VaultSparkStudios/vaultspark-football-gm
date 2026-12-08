#!/usr/bin/env node
// Lists the feedback notes players sent from the game, newest first.
//
// The service stores every note for 30 days (see public/privacy.html#feedback-privacy)
// and until S136 nothing read them: an operator had to open psql. This is the
// reader. It only ever runs SELECT, prints to the terminal, and writes nothing.
//
//   DATABASE_URL=postgres://... node ops/read-feedback.mjs [--days 7] [--category bug] [--json]
//
// Run it where the database is reachable (the backend host, or through an SSH
// tunnel). Notes carry no sender: there is nobody to reply to from here.
import pg from "pg";

export function parseArgs(argv) {
  const options = { days: 7, category: null, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") options.json = true;
    else if (arg === "--days") options.days = Number(argv[++i]);
    else if (arg === "--category") options.category = String(argv[++i] || "");
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!Number.isInteger(options.days) || options.days < 1 || options.days > 30) throw new Error("--days must be a whole number from 1 to 30.");
  if (options.category !== null && !/^[a-z][a-z0-9_-]{0,31}$/.test(options.category)) throw new Error("--category must be a short lowercase word.");
  return options;
}

export function formatNote(row) {
  const context = row.context && typeof row.context === "object" ? row.context : {};
  const where = [context.screen, context.season && `season ${context.season}`, context.week && `week ${context.week}`, context.viewport, context.theme, context.build]
    .filter(Boolean).join(" · ");
  const rating = row.rating == null ? "" : ` · rated ${row.rating}`;
  const when = new Date(row.received_at).toISOString().replace("T", " ").slice(0, 16);
  return `[${when}] ${row.category}${rating}\n  ${String(row.message).replace(/\s+/g, " ").trim()}\n  ${where || "no context"}`;
}

export async function readFeedback(pool, { days, category }) {
  const params = [days];
  let sql = "SELECT received_at, category, message, rating, context FROM community_stats.feedback WHERE received_at > now() - ($1::int * interval '1 day')";
  if (category) { params.push(category); sql += " AND category = $2"; }
  sql += " ORDER BY received_at DESC LIMIT 500";
  return (await pool.query(sql, params)).rows;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 5_000 });
  try {
    const rows = await readFeedback(pool, options);
    if (options.json) { process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`); return; }
    if (!rows.length) { console.log(`No feedback notes in the last ${options.days} day(s).`); return; }
    const byCategory = {};
    for (const row of rows) byCategory[row.category] = (byCategory[row.category] || 0) + 1;
    console.log(`${rows.length} note(s) in the last ${options.days} day(s): ${Object.entries(byCategory).map(([name, count]) => `${name} ${count}`).join(", ")}\n`);
    for (const row of rows) console.log(`${formatNote(row)}\n`);
  } finally {
    await pool.end();
  }
}

if (import.meta.url === new URL(`file://${process.argv[1]?.replace(/\\/g, "/").replace(/^([A-Za-z]:)/, "/$1")}`).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
