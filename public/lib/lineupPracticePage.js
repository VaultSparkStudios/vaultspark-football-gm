import { createApiClient } from "./api/createApiClient.js";
import { practiceBuildRevision } from "./deadlinePracticeContract.js";

const api = createApiClient();
const branchLabels = { next: "Next on the chart", young: "Other available quarterback" };
const scenario = "lineup-v1";
const endpoint = `/api/deadline-practice?case=${scenario}`;
const byId = id => document.getElementById(id);
const launch = byId("openLineupPractice");
const status = byId("lineupPracticeStatus");
const choices = byId("lineupPracticeChoices");
const results = byId("lineupPracticeResults");
const compare = byId("compareLineupPractice");
const observed = new Map();
const build = practiceBuildRevision(document.querySelector('meta[name="vsfgm-source-revision"]')?.content);
let busy = false;
let practice;

function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function run(work, progress) {
  if (busy) return;
  busy = true;
  const controls = [launch, compare, ...choices.querySelectorAll("button")];
  for (const control of controls) control.disabled = true;
  status.textContent = progress;
  try { await work(); }
  catch { status.textContent = "Practice could not finish. Try again. Your franchise is still in place."; }
  finally {
    busy = false;
    for (const control of controls) control.disabled = false;
  }
}

function renderResults() {
  results.replaceChildren(...[...observed.values()].map(row => {
    const card = element("article", "", "deadline-result-card");
    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("scenario", practice.caseId);
    url.searchParams.set("rules", practice.criteriaVersion);
    url.searchParams.set("lineup", row.choice);
    if (build) url.searchParams.set("build", build);
    url.hash = "lineup-practice";
    const replay = element("a", "Replay this lineup");
    replay.href = url.href;
    card.append(element("h3", row.player), element("p", `${row.score}–${row.opponentScore} against ${row.opponent}`, "deadline-result-score"),
      element("p", `${row.snaps} offensive snaps · ${row.yards} yards on ${row.attempts} attempts · ${row.interceptions} interceptions`), replay);
    return card;
  }));
  compare.hidden = observed.size === 0 || observed.size === 2;
}

async function play(choice) {
  const payload = await api(endpoint, { method: "POST", body: { choice } });
  observed.set(choice, payload.receipt);
  renderResults();
  status.textContent = observed.size === 2 ? "Both lineups played the same opening matchup. Compare their recorded results."
    : "Opening week finished. Play the other lineup to compare the same matchup.";
}

async function load() {
  const { briefing } = await api(endpoint);
  practice = briefing;
  byId("lineupPracticeBriefing").textContent = `${briefing.team}: ${briefing.starter} is out for the opener. Pick the quarterback who gets the first start.`;
  choices.replaceChildren(...Object.entries(briefing.choices).map(([id, player]) => {
    const card = element("article", "", "deadline-result-card");
    const button = element("button", `Start ${player.name}`, "btn-primary");
    button.type = "button";
    button.addEventListener("click", () => run(() => play(id), "Playing opening week…"));
    card.append(element("h3", branchLabels[id]), element("p", `${player.name} · age ${player.age} · overall ${player.overall}`),
      element("p", player.ratings.map(row => `${row.label} ${row.value}`).join(" · "), "small"), button);
    return card;
  }));
  status.textContent = "Choose a starter. Both options leave your saved league untouched.";
}

launch.addEventListener("click", () => run(load, "Opening the practice lineup…"));
compare.addEventListener("click", () => run(async () => {
  for (const branch of Object.keys(branchLabels)) if (!observed.has(branch)) await play(branch);
}, "Playing the alternative lineup…"));

const query = new URL(location.href).searchParams;
const replay = query.get("lineup");
if (Object.hasOwn(branchLabels, replay)) {
  run(async () => {
    await load();
    if (query.get("scenario") !== practice.caseId || query.get("rules") !== practice.criteriaVersion) {
      status.textContent = "This link uses a different practice scenario or set of rules. Choose a lineup to play the current case.";
      return;
    }
    if (query.has("build") && (!build || practiceBuildRevision(query.get("build")) !== build)) {
      status.textContent = "This link came from a different build. Choose a lineup to play the current build.";
      return;
    }
    await play(replay);
  }, "Opening the shared lineup…");
}
