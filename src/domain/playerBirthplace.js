import { OTHER_BIRTHPLACE_LOCALITIES, PLAYER_BIRTHPLACE_BASELINE, US_BIRTHPLACE_LOCALITIES } from "../data/playerBirthplaceBaseline.js";
import { derivedRng } from "../utils/rng.js";

const version = PLAYER_BIRTHPLACE_BASELINE.version;
const usRegions = US_BIRTHPLACE_LOCALITIES.map(([region, localities]) => ({ region, localities,
  count: localities.reduce((sum, [, count]) => sum + count, 0) }));
const otherCountries = new Map(OTHER_BIRTHPLACE_LOCALITIES.map(([country, observed, fallback]) => [country, { observed, fallback }]));

function pickByCount(rng, rows, countFor) {
  let pick = rng.next() * rows.reduce((sum, row) => sum + countFor(row), 0);
  for (const row of rows) {
    pick -= countFor(row);
    if (pick < 0) return row;
  }
  return rows.at(-1);
}

export function fictionalPlayerBirthplace(player) {
  const identity = player?.profile?.identity;
  if (identity?.source !== "fictional-generated" || !player.id || !identity.birthCountry) return null;
  const country = identity.birthCountry;
  const rng = derivedRng(`${version}:${player.id}:${country}`);
  let city = null;
  let region = null;
  let source = "country-only";
  if (country === "United States") {
    const selected = pickByCount(rng, usRegions, row => row.count);
    region = selected.region;
    [city] = pickByCount(rng, selected.localities, row => row[1]);
    source = "roster-cohort";
  } else {
    const places = otherCountries.get(country);
    if (places?.observed.length) {
      [city, region] = pickByCount(rng, places.observed, row => row[2]);
      source = "roster-cohort";
    } else if (places?.fallback.length) {
      [city, region] = rng.pick(places.fallback);
      source = "geographic-fallback";
    }
  }
  const label = [...new Set([city, region, country].filter(Boolean))].join(", ");
  return { city, region, country, label, source, version };
}
