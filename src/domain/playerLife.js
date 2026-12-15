import { abilityLabel } from "./attributeCategories.js";
import { positionRatingKeys } from "./ratings.js";
import { derivedRng } from "../utils/rng.js";

export const PLAYER_LIFE_VERSION = "fictional-player-life-v1";

const REGIONS = ["Cedar", "Granite", "River", "Redwood", "Silver", "Juniper", "Prairie", "Pine", "Lake", "Copper", "Summit", "Mesa", "Iron", "Bay", "Sage", "Maple"];
const DISTRICTS = ["Ridge", "Creek", "Valley", "Grove", "Falls", "Harbor", "Bend", "Bluff", "Park", "Point", "Crossing", "Hills"];
const COLLEGES = ["State", "Tech", "College", "University", "A&M", "Polytechnic"];

// Each entry associates a football origin with a skill the position can use.
// The underlying draw uses a stable football identity, independent of names,
// family, birth country, appearance, current ratings or the simulation RNG.
const PATHS = {
  QB: [["throwOnRun", "played shortstop and quarterback", "won games from the pocket and on designed rollouts"], ["throwAccuracyShort", "quarterbacked a quick-passing offense", "ran a timing offense that relied on short completions"], ["playRecognition", "started at quarterback and safety", "earned the starting job by reading pressure before the snap"]],
  RB: [["acceleration", "ran the 100 meters and returned kicks", "earned carries by hitting the crease early"], ["carrying", "carried a run-heavy offense in the playoffs", "became the trusted closer in one-score games"], ["catching", "played running back and slot receiver", "won third-down work as a receiver out of the backfield"]],
  WR: [["release", "ran track and caught passes", "beat press coverage as the boundary starter"], ["routeRunning", "played point guard and wide receiver", "moved from the boundary to the slot and learned the full route tree"], ["catching", "played receiver and cornerback", "became a reliable target on third down"]],
  TE: [["catching", "split time between power forward and tight end", "won targets in traffic down the seam"], ["runBlocking", "started at tight end and defensive end", "became a lead blocker on the goal line"], ["routeRunning", "followed one season at receiver with a move to tight end", "earned passing-down work with reliable underneath routes"]],
  OL: [["runBlocking", "wrestled and started on both lines", "moved interior defenders in a downhill run scheme"], ["passBlocking", "started at tackle and threw shot put", "held the edge in a pass-heavy offense"], ["awareness", "learned two line positions to cover absences", "called the protection as the starting center"]],
  DL: [["passRush", "threw discus and rushed the passer", "earned third-down snaps with an inside rush move"], ["blockShedding", "wrestled and played defensive tackle", "held up against double-teams in a two-gap front"], ["pursuit", "played fullback and defensive end", "built a role chasing plays outside the tackle box"]],
  LB: [["tackle", "played running back and linebacker", "became the first defender to the ball on inside runs"], ["pursuit", "ran the relay and played linebacker", "made a name chasing wide runs from the back side"], ["playRecognition", "called the defense and handled some fullback snaps", "earned the green dot by sorting motion and shifts"]],
  DB: [["manCoverage", "ran hurdles and played cornerback", "drew the top receiver in man coverage"], ["zoneCoverage", "started at safety and filled in at quarterback", "organized the deep secondary when the starter went down"], ["tackle", "returned punts and played both receiver and safety", "earned a starting spot supporting the run from deep"]],
  K: [["awareness", "played soccer and handled field goals", "earned long-distance attempts after winning a close camp competition"], ["discipline", "split time between soccer and kicking", "built a repeatable approach on a wet home field"], ["throwPower", "played basketball and handled kickoffs", "earned responsibility for kickoffs with dependable range"]],
  P: [["awareness", "played soccer and handled punts", "earned the job placing the ball away from returners"], ["discipline", "handled both kicking jobs for a small program", "became a regular on a directional punt unit"], ["throwPower", "played goalkeeper and punted on Fridays", "learned to flip the field from a backed-up formation"]]
};

const ACCOMPLISHMENTS = [
  "Earned the team’s most-improved award.", "Helped the team win a one-score playoff game.",
  "Earned a captain’s vote from teammates.", "Made the all-conference second team.",
  "Received honorable mention from conference coaches.", "Made the conference academic honor roll.",
  "Earned a game ball in the final home game.", "Helped the team reach a conference final."
];
const ROUTES = ["Signed early and stayed with the same program.", "Walked on and earned a scholarship.",
  "Redshirted while learning a second position.", "Transferred for a better chance to start.",
  "Worked through a crowded depth chart before starting in the final year.", "Took on a larger role after a coaching change."];
const COMMUNITY = ["helped run a youth flag-football session", "joined teammates for a school equipment drive",
  "volunteered at a community sports clinic", "visited a youth team’s practice", "helped a local league prepare for its opening weekend",
  "joined a teammate’s youth reading event", "shared film-study tips with a youth coaching group", "helped sort equipment for a community recreation league"];
const TRAINING = ["spent extra time reviewing practice film", "worked through a series of position-specific drills",
  "joined a small-group position session", "went over fundamentals with a position coach", "focused on repeatable footwork during individual drills",
  "used warmups to practice a more consistent setup"];
const PRODUCTION = {
  QB: ["passing", "yards", "passing yards"], RB: ["rushing", "yards", "rushing yards"],
  WR: ["receiving", "yards", "receiving yards"], TE: ["receiving", "rec", "catches"],
  OL: ["snaps", "passBlock", "pass-blocking snaps"], DL: ["defense", "sacks", "sacks"],
  LB: ["defense", "tackles", "tackles"], DB: ["defense", "int", "interceptions"],
  K: ["kicking", "fgm", "made field goals"], P: ["punting", "yards", "punting yards"]
};

function draw(player, key) {
  return derivedRng(`${PLAYER_LIFE_VERSION}:${player?.id}:${key}`);
}

export function playerCareerPath(player) {
  const hasOrigin = player?.profile?.identity?.source === "fictional-generated";
  const originalPosition = player?.id?.match(/^P\d{4}-.+-(QB|RB|WR|TE|OL|DL|LB|DB|K|P)-\d+$/)?.[1] || player?.position;
  const paths = PATHS[originalPosition];
  if (!hasOrigin || !player.id || !paths) return null;
  const path = draw(player, "path").pick(paths);
  const name = (key, suffixes) => {
    const rng = draw(player, key);
    return `${rng.pick(REGIONS)} ${rng.pick(DISTRICTS)} ${rng.pick(suffixes)}`;
  };
  const highSchool = name("school", ["High School", "Central High", "East High", "West High", "Academy"]);
  const college = player.profile.college || name("college", COLLEGES);
  const [ratingKey, schoolRole, collegeRole] = path;
  const trial = draw(player, "accomplishment");
  const achievement = trial.pick(ACCOMPLISHMENTS);
  return { version: PLAYER_LIFE_VERSION, highSchool, college, schoolRole, collegeRole, achievement,
    route: draw(player, "college-route").pick(ROUTES), ratingKey, ratingLabel: abilityLabel(ratingKey, originalPosition) };
}

export function canUseCareerTraining(player, path = playerCareerPath(player)) {
  return Boolean(path && player.status === "active" && player.teamId && !["FA", "WAIVER"].includes(player.teamId)
    && positionRatingKeys(player.position).includes(path.ratingKey)
    && Number.isFinite(player.ratings?.[path.ratingKey]) && player.ratings[path.ratingKey] <= 98
    && !(Number.isFinite(player.potential) && player.overall >= player.potential));
}

export function playerLifeFor({ player, year, week, phase, timeline = [], awards = [], transactions = [], rehab = [], workout, ownsPlayer = false, isProspect = false, dynamicNarratives = true }) {
  const path = playerCareerPath(player);
  const events = [];
  const active = !isProspect && player.status === "active" && player.teamId && !["FA", "WAIVER"].includes(player.teamId);
  const add = (kind, year, week, text, source = "League record") => events.push({ kind, year, week, text, source });
  for (const row of awards.filter(row => row.year && typeof row.award === "string").sort((a, b) => b.year - a.year).slice(0, 4)) {
    add("Award", row.year, null, row.award);
  }
  for (const row of rehab.slice(0, 3)) {
    if (!row.year || row.playerId !== player.id) continue;
    add("Recovery", row.year, row.week, "Cleared to return after completing injury rehabilitation.");
  }
  for (const row of transactions.filter(row => ["rehab-plan", "body-program"].includes(row.type)).slice(0, 4)) {
    const label = row.details?.label;
    if (row.year && typeof label === "string") add(row.type === "rehab-plan" ? "Recovery plan" : "Training plan", row.year, row.week, label);
  }
  for (const move of Array.isArray(player.storyTrainingHistory) ? player.storyTrainingHistory : []) {
    if (!Number.isInteger(move.year) || typeof move.key !== "string" || move.change !== 1) continue;
    add("Development", move.year, null, `Offseason work added 1 point to ${abilityLabel(move.key, player.position).toLowerCase()} before annual adjustments.`);
  }
  if (Number.isInteger(workout?.event?.year) && Number.isFinite(workout.forty)) {
    add("Workout", workout.event.year, null, `Ran a ${workout.forty.toFixed(2)}-second 40-yard dash at the recorded workout.`);
  }
  if (dynamicNarratives && path && active && Number.isInteger(year) && Number.isInteger(week)) {
    // One eligible window per event per year. Browsing never rolls a second
    // event, and fictional human-interest notes carry no hidden penalties.
    const regular = phase === "regular-season";
    const community = draw(player, `${year}:community`);
    const eventWeek = community.int(2, 17);
    if (regular && week >= eventWeek && community.chance(.24)) {
      add("Around the club", year, eventWeek, `${player.name} ${community.pick(COMMUNITY)}.`, "Fictional club note");
    }
    const training = draw(player, `${year}:${regular ? "practice" : phase}`);
    const trainingWeek = regular ? training.int(1, 18) : null;
    if ((regular || phase === "postseason" || phase === "preseason" || phase === "offseason")
      && !(Number(player.injury?.weeksRemaining) > 0) && training.chance(regular ? .52 : .46)
      && (!regular || week >= trainingWeek)) {
      const spotlight = regular ? "Practice" : phase === "postseason" ? "Playoff preparation" : phase === "preseason" ? "Training camp" : "Offseason";
      add(spotlight, year, trainingWeek, `${player.name} ${training.pick(TRAINING)}. The focus was ${path.ratingLabel.toLowerCase()}.`, "Fictional club note");
    }
  }
  const seasons = timeline.filter(row => (row.stats?.games || 0) > 0);
  const last = seasons.at(-1);
  const debut = seasons[0];
  const starts = seasons.reduce((sum, row) => sum + Number(row.stats?.gamesStarted || 0), 0);
  const [category, field, label] = PRODUCTION[player.position] || [];
  const marks = seasons.map(row => ({ year: row.year, value: row.stats?.[category]?.[field] }));
  const best = marks.filter(mark => Number.isFinite(mark.value) && mark.value > 0)
    .sort((a, b) => b.value - a.value || b.year - a.year)[0];
  const career = last ? { seasons: seasons.length, debutYear: debut.year, lastYear: last.year,
    starts, lastClub: last.teamName || null, awards: awards.length, titles: seasons.filter(row => row.champion).length,
    best: best ? { ...best, label } : null } : null;
  const canTrain = ownsPlayer && !isProspect && canUseCareerTraining(player, path);
  return { path, career, canTrain, trainingQueued: ownsPlayer && !isProspect && player.bodyProgram === "craft" && player.bodyProgramTeamId === player.teamId,
    updates: events.sort((a, b) => b.year - a.year || (b.week ?? 0) - (a.week ?? 0)).slice(0, 8) };
}
