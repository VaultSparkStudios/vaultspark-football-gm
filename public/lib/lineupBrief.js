export function buildLineupBrief({ year, week, team, position, options }) {
  const ratingLabels = [...new Set(options.flatMap(option => (option.player.keyRatings || []).map(row => row.label)))];
  return {
    schemaVersion: "1.0",
    kind: "co-gm-lineup-briefing",
    year, week, team, position,
    rule: "Choose who should play first. Eligibility and fit matter. A change in order does not change contracts. Saved snap shares describe a plan, never a prediction.",
    ratingLabels,
    options: options.map(({ player, status, share }) => {
      const grades = new Map((player.keyRatings || []).map(row => [row.label, row.value]));
      return {
        id: player.id, name: player.name, available: !status.out, status: status.text,
        capHit: Number.isFinite(player.contract?.capHit) ? player.contract.capHit : null,
        snapShare: Number.isFinite(share) ? share : null,
        grades: ratingLabels.map(label => grades.get(label) ?? null)
      };
    })
  };
}
