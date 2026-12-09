/**
 * The club's current run, read from the results it has actually played.
 *
 * Four systems read `team.season.streak` (streak headlines, the tone of the
 * post-game podium, the locker-room crisis event and its resolution) and
 * nothing ever wrote it, so for the project's whole history every one of them
 * saw zero and none of them fired. Rather than add a second stored number that
 * can drift from the results, the run is derived from `weekResults`, which the
 * season simulator already appends to after every game. A save made before this
 * change gets the right answer mid-season with no migration.
 *
 * Positive is consecutive wins, negative is consecutive losses, counted back
 * from the most recent game. A tie ends a run in either direction.
 */
export function seasonStreak(season) {
  const results = Array.isArray(season?.weekResults) ? season.weekResults : [];
  let run = 0;
  for (let index = results.length - 1; index >= 0; index -= 1) {
    const result = results[index]?.result;
    if (result !== "W" && result !== "L") break;
    const step = result === "W" ? 1 : -1;
    if (run !== 0 && Math.sign(run) !== step) break;
    run += step;
  }
  return run;
}
