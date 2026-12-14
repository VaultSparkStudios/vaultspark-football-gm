import { positionRatingWeights } from "./ratings.js";
import { visiblePositionRatings } from "./attributeCategories.js";

const seasonLabels = { regular: "Regular season", playoffs: "Playoffs", all: "Combined" };

function productionFor(position, stats) {
  const { passing, rushing, receiving, blocking, defense, kicking, punting, snaps } = stats;
  const count = (label, value) => Number.isFinite(value) ? { label, value } : null;
  const ratio = (label, value, sample, sampleLabel, scale = 1) => Number.isFinite(value) && sample > 0
    ? { label, value: Math.round(value / sample * scale * 10) / 10, sample, sampleLabel, ...(scale === 100 ? { unit: "%" } : {}) }
    : null;
  const made = (label, value, sample, sampleLabel) => Number.isFinite(value) && sample > 0
    ? { label, value, sample, sampleLabel, unit: "made" }
    : null;

  switch (position) {
    case "QB": return passing?.att > 0 ? [
      ratio("Yards per attempt", passing.yards, passing.att, "attempts"),
      ratio("Completion rate", passing.cmp, passing.att, "attempts", 100),
      count("Passing touchdowns", passing.td), count("Interceptions thrown", passing.int)
    ] : [];
    case "RB": return [
      count("Rushing yards", rushing?.att > 0 ? rushing.yards : null),
      ratio("Yards per carry", rushing?.yards, rushing?.att, "carries"),
      count("Receiving yards", receiving?.targets > 0 ? receiving.yards : null),
      count("Rushing touchdowns", rushing?.att > 0 ? rushing.td : null)
    ];
    case "WR":
    case "TE": return receiving?.targets > 0 ? [
      count("Targets", receiving.targets), count("Receiving yards", receiving.yards),
      ratio("Catch rate", receiving.rec, receiving.targets, "targets", 100),
      count("Receiving touchdowns", receiving.td)
    ] : [];
    case "OL": return [
      count("Starts", stats.gamesStarted), count("Pass-block snaps", snaps?.passBlock),
      count("Pressures allowed", snaps?.passBlock > 0 ? blocking?.pressuresAllowed : null)
    ];
    case "DL": return [count("Sacks", defense?.sacks), count("Quarterback hits", defense?.qbHits), count("Tackles for loss", defense?.tfl)];
    case "LB": return [count("Tackles", defense?.tackles), count("Tackles for loss", defense?.tfl), count("Passes defended", defense?.passDefended)];
    case "DB": return [count("Passes defended", defense?.passDefended), count("Interceptions", defense?.int), count("Tackles", defense?.tackles)];
    case "K": return [
      made("Field goals", kicking?.fgm, kicking?.fga, "attempts"),
      made("Inside 40 yards", kicking?.fgM40, kicking?.fgA40, "attempts"),
      made("From 50+ yards", kicking?.fgM50, kicking?.fgA50, "attempts"),
      made("Extra points", kicking?.xpm, kicking?.xpa, "attempts")
    ];
    case "P": return punting?.punts > 0 ? [
      ratio("Gross yards per punt", punting.yards, punting.punts, "punts"),
      count("Punts inside the 20", punting.in20), count("Touchbacks", punting.touchbacks)
    ] : [];
    default: return [];
  }
}

// Build from the same public projection the caller is allowed to inspect.
// Keep the metric sample and season explicit when the latest data is historical.
export function buildPositionEvaluation({ player, timeline, seasonType, currentYear }) {
  const seasonLabel = seasonLabels[seasonType] || seasonLabels.regular;
  if (player.isDraftProspect) {
    return { seasonLabel, ratings: [], production: [], year: null, games: null, scoutOnly: true };
  }

  const ratings = positionEvaluationRatings(player.position, player.ratings);
  const latest = timeline.reduce((selected, row) => {
    if (!row.stats?.games && !productionFor(row.pos || player.position, row.stats || {}).some(metric => metric?.value || metric?.sample)) return selected;
    return !selected || row.year > selected.year ? row : selected;
  }, null);
  const position = latest?.pos || player.position;
  return {
    seasonLabel, ratings,
    production: latest ? productionFor(position, latest.stats).filter(Boolean) : [],
    year: latest?.year ?? null,
    games: latest?.stats?.games ?? null,
    position,
    historical: latest != null && latest.year < currentYear,
    scoutOnly: false
  };
}

export function positionEvaluationRatings(position, ratings) {
  const weights = positionRatingWeights(position) || {};
  return visiblePositionRatings(position, ratings).sort((a, b) => weights[b.key] - weights[a.key]).slice(0, 5);
}
