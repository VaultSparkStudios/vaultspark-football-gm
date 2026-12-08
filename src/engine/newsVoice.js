/**
 * newsVoice — the league desk's phrasing.
 *
 * Every weekly headline used one fixed sentence per kind, so a season read as
 * the same four lines with the names swapped. Each kind now has several ways of
 * saying the same fact. The choice is a hash of the event itself (year, week,
 * clubs), so it consumes no random draw, the same league always reads the same
 * way, and a restored save cannot re-word its own history.
 *
 * A variant may only restate facts passed in. Nothing here invents a cause, a
 * quote or a standing the caller did not supply.
 */
function hash32(input) {
  let h = 1779033703 ^ input.length;
  for (let index = 0; index < input.length; index += 1) {
    h = Math.imul(h ^ input.charCodeAt(index), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export const NEWS_VOICE = Object.freeze({
  blowout: [
    "{winner} routs {loser} {score} in Week {week}",
    "{winner} runs away from {loser}, {score}",
    "No contest: {winner} {score} over {loser}",
    "{loser} had no answer for {winner} in a {margin}-point loss",
    "{winner} by {margin}: a Week {week} statement against {loser}"
  ],
  upsetHome: [
    "{winner} ({winnerRecord}) takes down {loser} ({loserRecord}) at home",
    "{loser} stumbles at {winner}, {score}",
    "Upset in Week {week}: {winner} beats {loser}, {score}",
    "{winner} was {gap} wins behind {loser}. It won anyway, {score}"
  ],
  upsetRoad: [
    "{winner} ({winnerRecord}) goes on the road and beats {loser} ({loserRecord})",
    "{loser} drops one at home to {winner}, {score}",
    "Road upset in Week {week}: {winner} over {loser}, {score}",
    "{winner} was {gap} wins behind {loser} and won in their building, {score}"
  ],
  winStreak: [
    "{team} has won {count} straight",
    "{count} in a row for {team} ({record})",
    "{team} keeps winning: the streak is {count}",
    "Nobody has beaten {team} in {count} weeks"
  ],
  lossStreak: [
    "{team} has dropped {count} in a row",
    "{count} straight losses for {team} ({record})",
    "The slide continues: {team} has lost {count} straight",
    "{team} has not won in {count} weeks"
  ],
  contender: [
    "{team} ({record}) is closing in on a playoff berth",
    "{team} is {record} with the playoffs in reach",
    "At {record}, {team} is playing for seeding",
    "{team} ({record}) keeps its playoff push on course"
  ],
  trade: [
    "Trade: {player} dealt from {from} to {to}",
    "{to} acquires {player} from {from}",
    "{from} sends {player} to {to}",
    "{player} is headed to {to} in a deal with {from}"
  ],
  signing: [
    "{player} ({position}, {overall} OVR) signs with {team} for ${salary}M",
    "{team} lands {player} ({position}, {overall} OVR) on a ${salary}M deal",
    "{player} picks {team}: ${salary}M for the {overall}-rated {position}",
    "{team} wins the bidding for {player} ({position}, {overall} OVR), ${salary}M"
  ]
});

/**
 * One line for `kind`, chosen by `key` and filled from `facts`. A fact the
 * template names but the caller did not pass is a programming error, not a
 * blank in a headline.
 */
export function newsLine(kind, key, facts = {}) {
  const variants = NEWS_VOICE[kind];
  if (!variants) throw new Error(`newsVoice: unknown kind "${kind}"`);
  const template = variants[hash32(`${kind}:${key}`) % variants.length];
  return template.replace(/\{(\w+)\}/g, (_, name) => {
    const value = facts[name];
    if (value === undefined || value === null || value === "") throw new Error(`newsVoice: ${kind} needs "${name}"`);
    return String(value);
  });
}
