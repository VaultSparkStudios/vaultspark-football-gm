/**
 * Comparable players: who in today's league a player most resembles.
 *
 * Built only from what any club can already see of a rostered player — the
 * position, age, overall, playing archetype and listed weight. Potential and
 * scouting reads are never an input, so a comparison cannot leak a hidden
 * number. Unsigned prospects have no public ratings and get no comparables.
 *
 * Pure and deterministic: no random draw, ties broken by player id.
 */
const ARCHETYPE_MISMATCH = 2.5;
const AGE_WEIGHT = 0.6;
const WEIGHT_WEIGHT = 0.02;

const finite = (value) => Number.isFinite(Number(value));

export function comparableDistance(player, other) {
  const overall = Math.abs(Number(player.overall) - Number(other.overall));
  const age = Math.abs(Number(player.age) - Number(other.age)) * AGE_WEIGHT;
  const archetype = player.archetype && other.archetype && player.archetype === other.archetype ? 0 : ARCHETYPE_MISMATCH;
  const weight = finite(player.weightLbs) && finite(other.weightLbs)
    ? Math.abs(Number(player.weightLbs) - Number(other.weightLbs)) * WEIGHT_WEIGHT
    : 0;
  return overall + age + archetype + weight;
}

/**
 * The `limit` closest active players at the same position. Each row says why
 * it matched, in facts the reader can check against the two cards.
 */
export function findComparables(player, pool = [], { limit = 3, maxDistance = 9 } = {}) {
  if (!player || !player.position || !finite(player.overall) || !finite(player.age)) return [];
  if (player.status === "retired") return [];
  const rows = [];
  for (const other of pool) {
    if (!other || other.id === player.id || other.position !== player.position) continue;
    if (other.status !== "active" || !other.teamId || !finite(other.overall) || !finite(other.age)) continue;
    const distance = comparableDistance(player, other);
    if (distance > maxDistance) continue;
    rows.push({ other, distance });
  }
  rows.sort((a, b) => a.distance - b.distance || String(a.other.id).localeCompare(String(b.other.id)));
  return rows.slice(0, Math.max(0, limit)).map(({ other, distance }) => {
    const overallGap = Number(other.overall) - Number(player.overall);
    const ageGap = Number(other.age) - Number(player.age);
    const sameStyle = Boolean(player.archetype) && player.archetype === other.archetype;
    return {
      id: other.id,
      name: other.name,
      teamId: other.teamId,
      age: Number(other.age),
      overall: Number(other.overall),
      archetype: other.archetype || null,
      sameStyle,
      overallGap,
      ageGap,
      distance: Math.round(distance * 100) / 100,
      why: [
        sameStyle ? "same playing style" : "different style",
        overallGap === 0 ? "same overall" : `${Math.abs(overallGap)} overall ${overallGap > 0 ? "higher" : "lower"}`,
        ageGap === 0 ? "same age" : `${Math.abs(ageGap)} year${Math.abs(ageGap) === 1 ? "" : "s"} ${ageGap > 0 ? "older" : "younger"}`
      ].join(", ")
    };
  });
}
