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
// These are in PATHS order so the achievement follows the sport and role
// already established in the player's background.
const SCHOOL_HIGHLIGHTS = {
  QB: ["Played in the district baseball final at shortstop.", "Finished a school-record completion streak on a drive that started at his own goal line.", "Accounted for a touchdown on offense and an interception on defense in the same playoff game."],
  RB: ["Qualified for the regional 100-meter final the spring before his senior football season.", "Ran for the tying score and handled every carry on the winning drive of a playoff game.", "Converted fourth downs as both a runner and a receiver on successive drives."],
  WR: ["Anchored a district-winning relay after earning a varsity receiving job the previous fall.", "Helped his basketball team win a district playoff game with a late steal and assist.", "Caught a touchdown and broke up a potential tying pass in the same rivalry game."],
  TE: ["Started in the frontcourt for a basketball team that reached the district semifinal.", "Caught a touchdown and forced a fumble in the same playoff win.", "Made the winning catch in overtime after switching from receiver to tight end."],
  OL: ["Placed at his regional wrestling meet after starting both ways in the football playoffs.", "Reached the district shot-put final the spring after his first full season at tackle.", "Started at two spots on the line in one postseason and handled the protection calls at both."],
  DL: ["Won a district discus meet before his final season on the defensive line.", "Placed at a district wrestling meet after taking the toughest interior assignment on Friday nights.", "Scored from short yardage and later made the fourth-down stop that sealed the same game."],
  LB: ["Scored from the backfield and forced a fumble from linebacker in the same rivalry game.", "Ran the second leg on a relay team that reached the regional final.", "Recovered a fumble and later made the lead block on the winning touchdown in a playoff game."],
  DB: ["Reached the regional hurdles final a few months after earning the field-side corner job.", "Threw a touchdown in relief and sealed the game with an interception from safety.", "Returned a punt for a touchdown and made a goal-line tackle in the same game."],
  K: ["Converted a late penalty in a soccer knockout game and hit a walk-off field goal the following fall.", "Hit a second field goal into a crosswind from farther out after a penalty erased the first.", "Earned the kickoff job with a touchback in a preseason scrimmage."],
  P: ["Started in a district soccer semifinal before spending the fall as the varsity punter.", "Handled both kicking jobs in a playoff win and pinned the opponent deep on the last punt.", "Saved a penalty shootout as a goalkeeper before winning the varsity punt job."]
};
const PREP_CONTEXT = [
  "The coaches kept it on the season film they showed to visiting recruiters.",
  "He marked the date on the tape he sent to college coaches.",
  "His senior teammates picked it for their end-of-year highlight reel.",
  "It was a turning point in a season when he was still earning his role.",
  "The playbook he kept from that season still had handwritten notes in the margins."
];
const ROUTES = ["Signed early and stayed with the same program.", "Walked on and earned a scholarship.",
  "Redshirted while learning a second position.", "Transferred for a better chance to start.",
  "Worked through a crowded depth chart before starting in the final year.", "Took on a larger role after a coaching change."];
const SCHOOL_MOMENTS = {
  QB: ["Led a winning drive with no timeouts left.", "Called his own protections when the starting center went down.", "Took over at quarterback two games into the season."],
  RB: ["Converted three short-yardage third downs on the final drive of a rivalry game.", "Started as a returner before earning regular carries.", "Finished a playoff win at fullback after two blockers left the game."],
  WR: ["Moved into the slot after taking most of his junior-year snaps outside.", "Caught the go-ahead pass against the school across town.", "Earned varsity snaps first as a blocker on the punt return team."],
  TE: ["Lined up next to the tackle on short downs and in the slot on passing downs.", "Made his first varsity start as an extra blocker.", "Caught both of his team’s red-zone touchdowns in a rivalry game."],
  OL: ["Finished a playoff game at guard after starting it at tackle.", "Learned to snap on the scout team before taking varsity reps at center.", "Made the line calls for an offense with two first-year starters."],
  DL: ["Moved inside on third down to rush against guards.", "Deflected a pass on the goal line to end a scoring threat.", "Played a full overtime series without coming off the field."],
  LB: ["Took over the defensive calls after the captain graduated.", "Made consecutive stops on the goal line in a playoff game.", "Moved from the edge to the middle as a senior."],
  DB: ["Started at nickel before earning a job outside.", "Tracked the opposing team’s lead receiver across formations.", "Broke up a fourth-down pass in the final minute of a rivalry game."],
  K: ["Made a late field goal after a timeout on a wet field.", "Kicked off from several different marks during camp to learn to control placement.", "Took over placekicking after converting an extra point in an open tryout."],
  P: ["Pinned the opponent inside the 10 on consecutive possessions.", "Took his first varsity snaps from a rugby-style rollout.", "Practiced taking low snaps after a midseason change at long snapper."]
};
const COLLEGE_CRAFT = {
  throwOnRun: "Ran rollout drills in both directions after the regular practice period.",
  throwAccuracyShort: "Worked with slot receivers on hitting the back shoulder against inside leverage.",
  playRecognition: "Tagged motion and formation changes in a personal film notebook.",
  acceleration: "Broke down the first two steps of each run with a track coach.",
  carrying: "Rehearsed changing the ball to his outside arm as the second defender closed.",
  catching: "Practiced late hands and tracking throws through traffic.",
  release: "Worked against the same press corner in one-on-ones until he could beat the jam to either side.",
  routeRunning: "Timed his breaks against live coverage instead of running routes on air.",
  runBlocking: "Drilled the second step of combination blocks with the adjacent lineman.",
  passBlocking: "Kept a film cutup of the rush moves that had beaten his pass set.",
  awareness: "Helped a younger teammate learn the unit’s calls and assignments.",
  passRush: "Used scout-team reps to build a counter after his first move was stopped.",
  blockShedding: "Rehearsed separating from combination blocks against the first-team line.",
  pursuit: "Reviewed missed tackles to see where he had flattened his pursuit angle.",
  tackle: "Spent individual periods closing space before committing to the tackle.",
  manCoverage: "Matched up with the quickest receiver on the roster in red-zone drills.",
  zoneCoverage: "Charted receivers crossing his zone and reviewed the handoffs with the secondary.",
  discipline: "Started timing his approach from the first step to contact.",
  throwPower: "Added range by improving his plant step and follow-through."
};
const COMMUNITY = ["helped run a youth flag-football session", "joined teammates for a school equipment drive",
  "volunteered at a community sports clinic", "visited a youth team’s practice", "helped a local league prepare for its opening weekend",
  "joined a teammate’s youth reading event", "shared film-study tips with a youth coaching group", "helped sort equipment for a community recreation league"];
const FIELD_NOTES = {
  "Training camp": ["used a meeting with the position coach to get a head start on", "asked a veteran in his room to walk him through", "set aside time between installs to study"],
  Practice: ["marked up practice film with a teammate, focusing on", "used his position meeting to work through", "brought a question to the film room about"],
  "Postseason film study": ["went back through regular-season film for examples of", "used a cutup from a recent game to revisit", "sat down with a teammate to review"],
  Offseason: ["built a list of film clips to study", "wrote his offseason film plan around", "asked his position coach for examples of"]
};
const POSITION_WORK = {
  QB: ["recognizing a late safety rotation", "resetting his base after sliding in the pocket", "finding the hot throw against pressure"],
  RB: ["pressing the original gap before cutting back", "locating the blitzer in pass protection", "finishing through contact in tight spaces"],
  WR: ["holding his route depth through contact", "selling a vertical stem before the break", "getting off the line cleanly against press"],
  TE: ["releasing past a defender on the line", "setting the edge on outside runs", "finding space between underneath defenders"],
  OL: ["passing off a twist with the adjacent lineman", "resetting his hands against a long-arm rush", "tracking the linebacker on a combination block"],
  DL: ["countering when his first rush move stalled", "staying square against a double-team", "reading whether the tackle was setting to run or pass"],
  LB: ["tracking a puller without overrunning the gap", "getting to his landmark after play-action", "recognizing when a back stayed in to block"],
  DB: ["staying square through a receiver’s release", "passing off a crossing route", "closing without losing leverage against the run"],
  K: ["starting at the same pace after a long wait", "keeping his plant foot stable on a slick surface", "adjusting kickoff placement to the wind"],
  P: ["placing the punt outside the numbers", "shortening his operation in a backed-up formation", "keeping the ball off the goal line on a short field"]
};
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
  const prep = draw(player, "prep-context");
  const trial = draw(player, "accomplishment");
  const achievement = trial.pick(ACCOMPLISHMENTS);
  return { version: PLAYER_LIFE_VERSION, originalPosition, highSchool, college, schoolRole, collegeRole, achievement,
    schoolMoment: draw(player, "school-moment").pick(SCHOOL_MOMENTS[originalPosition]),
    schoolHighlight: SCHOOL_HIGHLIGHTS[originalPosition][paths.indexOf(path)],
    schoolContext: prep.chance(.55) ? prep.pick(PREP_CONTEXT) : null,
    collegeCraft: COLLEGE_CRAFT[ratingKey],
    route: draw(player, "college-route").pick(ROUTES), ratingKey, ratingLabel: abilityLabel(ratingKey, originalPosition) };
}

function singleSeasonClub(row) {
  const gamesByTeam = Object.entries(row.stats.meta?.teamGames || {}).filter(([, games]) => games > 0);
  return gamesByTeam.length === 1 && gamesByTeam[0][0] === row.teamId && gamesByTeam[0][1] === row.stats.games
    ? row.teamName : null;
}

function careerChapters(seasons) {
  const chapters = [];
  const debut = seasons[0];
  const firstStart = seasons.find(row => Number(row.stats.gamesStarted) > 0);
  const debutClub = debut && singleSeasonClub(debut);
  if (debut) chapters.push({ year: debut.year, kind: "First recorded season",
    text: `Appeared in ${debut.stats.games} ${debut.stats.games === 1 ? "game" : "games"}${debutClub ? ` with ${debutClub}` : ""}.` });
  if (firstStart) chapters.push({ year: firstStart.year, kind: "First recorded starts",
    text: `Started ${firstStart.stats.gamesStarted} of ${firstStart.stats.games} appearances that season.` });
  const established = seasons.find(row => Number(row.stats.gamesStarted) >= 10);
  const establishedClub = established && singleSeasonClub(established);
  if (established && established !== firstStart) chapters.push({ year: established.year, kind: "First 10-start season",
    text: `Started ${established.stats.gamesStarted} games${establishedClub ? ` with ${establishedClub}` : ""}.` });
  for (const [index, row] of seasons.entries()) {
    const previous = seasons[index - 1];
    if (previous?.pos && row.pos && previous.pos !== row.pos) {
      chapters.push({ year: row.year, kind: "New position",
        text: `The season record lists ${row.pos}, following ${previous.pos} the previous recorded season.` });
    }
  }
  return chapters.sort((a, b) => a.year - b.year);
}

function addSeasonNotes(add, player, path, year, week, phase) {
  const regular = phase === "regular-season";
  const offseason = phase === "offseason";
  const closed = ["postseason", "season-awards", "offseason"].includes(phase);
  const publish = (kind, noteWeek, text) => add(kind, year, noteWeek, text, "Fictional club note");
  const community = draw(player, `${year}:community`);
  const eventWeek = community.int(2, 17);
  if ((closed || (regular && week >= eventWeek)) && community.chance(.24)) {
    publish("Around the club", eventWeek, `${player.name} ${community.pick(COMMUNITY)}.`);
  }
  const practice = draw(player, `${year}:practice`);
  const practiceWeek = practice.int(1, 18);
  if ((closed || (regular && week >= practiceWeek)) && practice.chance(.52)) {
    publish("Practice", practiceWeek, fieldNote(player, path, "Practice", practice));
  }
  const note = phase === "postseason" ? "Postseason film study" : phase === "preseason" ? "Training camp" : offseason ? "Offseason" : null;
  const training = draw(player, `${year}:${phase}`);
  if (note && training.chance(.46)) publish(note, null, fieldNote(player, path, note, training));
}

function fieldNote(player, path, kind, rng) {
  const action = rng.pick(FIELD_NOTES[kind]);
  const focus = rng.pick(POSITION_WORK[path.originalPosition]);
  return `${player.name} ${action} ${focus}.`;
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
    const injury = typeof row.injuryType === "string" && row.injuryType.trim();
    add("Recovery", row.year, row.week, injury
      ? `Completed rehabilitation for ${injury.toLowerCase()}. Game-day selection is separate.`
      : "Completed injury rehabilitation. Game-day selection is separate.");
  }
  for (const row of transactions.filter(row => ["rehab-plan", "body-program"].includes(row.type)).slice(0, 4)) {
    const label = row.details?.label;
    if (row.year && typeof label === "string") add(row.type === "rehab-plan" ? "Recovery plan" : "Training plan", row.year, row.week, label);
  }
  for (const move of Array.isArray(player.storyTrainingHistory) ? player.storyTrainingHistory : []) {
    if (!Number.isInteger(move.year) || typeof move.key !== "string" || move.change !== 1) continue;
    add("Development", move.year, null, `Offseason work added 1 point to ${abilityLabel(move.key, player.position).toLowerCase()} before annual adjustments.`);
  }
  if (Number.isInteger(workout?.event?.year)) {
    const results = [
      Number.isFinite(workout.forty) && `${workout.forty.toFixed(2)} seconds in the 40-yard dash`,
      Number.isFinite(workout.vertical) && `${workout.vertical} inches in the vertical jump`,
      Number.isFinite(workout.bench) && `${workout.bench} bench-press reps`
    ].filter(Boolean);
    if (results.length) add("Workout", workout.event.year, null, `Recorded ${results.join(" · ")}.`);
  }
  if (dynamicNarratives && path && active && Number.isInteger(year) && Number.isInteger(week)) {
    addSeasonNotes(add, player, path, year, week, phase);
  }
  const seasons = timeline.filter(row => Number.isInteger(row.year) && (row.stats?.games || 0) > 0)
    .sort((a, b) => a.year - b.year);
  const last = seasons.at(-1);
  const debut = seasons[0];
  const starts = seasons.reduce((sum, row) => sum + Number(row.stats?.gamesStarted || 0), 0);
  const games = seasons.reduce((sum, row) => sum + Number(row.stats.games), 0);
  const [category, field, label] = PRODUCTION[player.position] || [];
  const marks = seasons.map(row => ({ year: row.year, value: row.stats?.[category]?.[field] }));
  const best = marks.filter(mark => Number.isFinite(mark.value) && mark.value > 0)
    .sort((a, b) => b.value - a.value || b.year - a.year)[0];
  const career = last ? { seasons: seasons.length, debutYear: debut.year, lastYear: last.year, games,
    starts, lastClub: singleSeasonClub(last), awards: awards.length, titles: seasons.filter(row => row.champion).length,
    best: best ? { ...best, label } : null, chapters: careerChapters(seasons) } : null;
  const canTrain = ownsPlayer && !isProspect && canUseCareerTraining(player, path);
  return { path, career, canTrain, trainingQueued: ownsPlayer && !isProspect && player.bodyProgram === "craft" && player.bodyProgramTeamId === player.teamId,
    updates: events.sort((a, b) => b.year - a.year || (b.week ?? 0) - (a.week ?? 0)).slice(0, 8) };
}
