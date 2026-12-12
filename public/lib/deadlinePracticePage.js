import { createApiClient } from "./api/createApiClient.js";
import { browserStorage } from "./browserStorage.js";
import { compareToHolding, DEADLINE_PRACTICE_BRANCHES, deadlineReplayUrl, practiceBuildRevision, readDeadlineReplay } from "./deadlinePracticeContract.js";

const api = createApiClient();
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const endpoint = "/api/deadline-practice";
const byId = id => document.getElementById(id);
const storage = browserStorage();
const buttons = [...document.querySelectorAll("[data-deadline-choice]")];
const launch = byId("loadDeadlinePractice");
const status = byId("deadlinePracticeStatus");
const remainingButton = byId("runRemainingDeadlineBranches");
const shareChoice = byId("deadlineShareChoice");
const shareStatus = byId("deadlineShareStatus");
const replayFallback = byId("deadlineReplayFallback");
const replayField = byId("deadlineReplayLink");
const outcomes = new Map();
const branches = Object.keys(DEADLINE_PRACTICE_BRANCHES);
let caseId = null;
let criteriaVersion = null;
let storageKey = null;
let build = null;
let team = "";
const RESULT_TITLES = { accepted: "Deal accepted", rejected: "Counter declined", held: "Held your picks" };
const CHECKS = [
  ["addedDefender", "Added the defender"],
  ["wonGame", "Won the next game"],
  ["keptSecondRoundPick", "Kept the second-round pick"],
  ["keptCapRoom", "Kept all starting cap room"]
];

function renderOutcomes(selectedChoice = shareChoice.value) {
  const completed = branches.filter(choice => outcomes.has(choice));
  const choices = completed.map(choice => new Option(DEADLINE_PRACTICE_BRANCHES[choice], choice));
  shareChoice.replaceChildren(...choices);
  if (completed.includes(selectedChoice)) shareChoice.value = selectedChoice;
  shareStatus.textContent = "";
  replayFallback.hidden = true;
  remainingButton.hidden = completed.length === branches.length;
  const hold = outcomes.get("hold");
  const cards = completed.map(choice => {
    const outcome = outcomes.get(choice);
    const card = document.createElement("article");
    card.className = "deadline-result-card";
    const title = document.createElement("h4");
    title.textContent = choice === "counter" && outcome.dealStatus === "accepted" ? "Counter accepted" : RESULT_TITLES[outcome.dealStatus];
    const score = document.createElement("p");
    score.className = "deadline-result-score";
    score.textContent = `${outcome.game.score}–${outcome.game.opponentScore} vs. ${outcome.game.opponent}.`;
    const summary = document.createElement("p");
    summary.textContent = `Cap space ${currency.format(outcome.capAfterDecision)}. ${outcome.pick.year} Round ${outcome.pick.round} pick belongs to ${outcome.pick.owner}.`;
    const objectives = document.createElement("ul");
    for (const [key, label] of CHECKS) {
      const row = document.createElement("li");
      row.textContent = `${label} · ${outcome.objectives[key] ? "Yes" : "No"}`;
      objectives.append(row);
    }
    card.append(title, score, summary, objectives);
    const comparison = compareToHolding(outcome, hold);
    if (comparison) {
      const deltas = document.createElement("p");
      deltas.className = "deadline-result-delta";
      const signedCurrency = `${comparison.capChange > 0 ? "+" : ""}${currency.format(comparison.capChange)}`;
      deltas.textContent = `Compared with holding · ${signedCurrency} cap room · ${comparison.marginChange > 0 ? "+" : ""}${comparison.marginChange} points of game margin`;
      card.append(deltas);
    }
    return card;
  });
  byId("deadlinePracticeReceipts").replaceChildren(...cards);
  byId("deadlinePracticeResults").hidden = cards.length === 0;
}

function validReceipt(receipt, choice) {
  return receipt?.id === `${caseId}-${choice}` && receipt.choice === choice && receipt.criteriaVersion === criteriaVersion &&
    Object.hasOwn(RESULT_TITLES, receipt.dealStatus) && Number.isFinite(receipt.capAfterDecision) &&
    typeof receipt.pick?.owner === "string" && Number.isFinite(receipt.pick.year) && Number.isFinite(receipt.pick.round) &&
    typeof receipt.game?.opponent === "string" && Number.isFinite(receipt.game.score) && Number.isFinite(receipt.game.opponentScore) &&
    (choice === "hold") === (receipt.dealStatus === "held") && CHECKS.every(([key]) => typeof receipt.objectives?.[key] === "boolean");
}

function restoreOutcomes() {
  if (!storageKey) return;
  try {
    const prior = JSON.parse(storage?.getItem(storageKey) || "[]");
    for (const row of prior) {
      if (!branches.includes(row?.choice) || !validReceipt(row, row.choice)) continue;
      outcomes.set(row.choice, row);
    }
  } catch { /* The exercise also works without storage. */ }
}

function showReplayContext() {
  const replay = readDeadlineReplay(location.href);
  if (!replay) return;
  const notice = byId("deadlineReplayNotice");
  notice.hidden = false;
  if (replay.caseId !== caseId || replay.criteriaVersion !== criteriaVersion) {
    notice.textContent = "This link uses a different set of rules. You can play the current practice case below.";
    return;
  }
  const buildNote = replay.revision && replay.revision !== build ? " This link came from a different build. The replay will use the current game." : "";
  notice.textContent = `Shared branch · ${DEADLINE_PRACTICE_BRANCHES[replay.choice]}.${buildNote}`;
  buttons.find(button => button.dataset.deadlineChoice === replay.choice)?.setAttribute("aria-describedby", notice.id);
}

launch.addEventListener("click", async () => {
  launch.disabled = true;
  status.textContent = "Loading the practice league…";
  try {
    const { briefing } = await api(endpoint, { timeoutMs: 45_000 });
    build = practiceBuildRevision(document.querySelector('meta[name="vsfgm-source-revision"]')?.content);
    caseId = briefing.caseId;
    criteriaVersion = briefing.criteriaVersion;
    storageKey = criteriaVersion && build ? `${caseId}:${criteriaVersion}:${build}` : null;
    team = briefing.team;
    byId("deadlinePracticeTeams").textContent = `${briefing.team} and ${briefing.rival}`;
    const owner = briefing.ownerMandate ? ` Owner mandate: ${briefing.ownerMandate.replaceAll("-", " ")}.` : "";
    byId("deadlinePracticeBriefing").textContent = `The offer from ${briefing.rival} includes ${briefing.player.name}, a ${briefing.player.age}-year-old defensive lineman rated ${briefing.player.overall}. The deal drops your cap room from ${currency.format(briefing.capBefore)} to ${currency.format(briefing.capWithOffer)}. ${briefing.extension.name} is in the last year of his contract.${owner}`;
    buttons[0].textContent = `Trade a Round ${briefing.rounds.buy} pick`;
    buttons[1].textContent = `Counter with Round ${briefing.rounds.counter}`;
    restoreOutcomes();
    renderOutcomes();
    showReplayContext();
    byId("deadlinePracticeOffer").hidden = false;
    launch.hidden = true;
    byId("deadlinePracticeTeams").focus();
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message;
    launch.disabled = false;
  }
});

let runningBranches = false;
async function runBranches(choices) {
  if (runningBranches || !choices.length) return;
  runningBranches = true;
  for (const button of [...buttons, remainingButton]) button.disabled = true;
  try {
    for (const choice of choices) {
      status.textContent = `Playing ${DEADLINE_PRACTICE_BRANCHES[choice].toLowerCase()}…`;
      const { receipt } = await api(endpoint, { method: "POST", body: { choice }, timeoutMs: 45_000 });
      if (!validReceipt(receipt, choice)) throw new Error("The result could not be matched to this practice case. Refresh and try again.");
      outcomes.set(choice, receipt);
      if (storageKey) {
        try { storage?.setItem(storageKey, JSON.stringify([...outcomes.values()])); } catch {}
      }
      renderOutcomes(choices.length === 1 ? choice : undefined);
    }
    status.textContent = choices.length === 1 ? "Your branch result is ready." : "All branch results are ready.";
    byId("deadlineResultsHeading").focus();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    runningBranches = false;
    for (const button of [...buttons, remainingButton]) button.disabled = false;
  }
}

for (const button of buttons) button.addEventListener("click", () => runBranches([button.dataset.deadlineChoice]));
remainingButton.addEventListener("click", () => runBranches(branches.filter(choice => !outcomes.has(choice))));

shareChoice.addEventListener("change", () => {
  shareStatus.textContent = "";
  replayFallback.hidden = true;
});

byId("copyDeadlineReplayLink").addEventListener("click", async () => {
  const outcome = outcomes.get(shareChoice.value);
  if (!outcome) return;
  const link = deadlineReplayUrl(location.href, outcome.choice, build);
  try {
    await navigator.clipboard.writeText(link);
    if (shareChoice.value === outcome.choice) shareStatus.textContent = "Replay link copied.";
  } catch {
    if (shareChoice.value !== outcome.choice) return;
    replayField.value = link;
    replayFallback.hidden = false;
    replayField.focus();
    replayField.select();
    shareStatus.textContent = "Copy the replay link below.";
  }
});

byId("downloadDeadlineReplayCard").addEventListener("click", async (event) => {
  const outcome = outcomes.get(shareChoice.value);
  if (!outcome) return;
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const { buildMomentCardSvg, rasterizeMomentCard } = await import("./momentCard.js");
    const svg = buildMomentCardSvg({
      kind: "deadline-practice", headline: DEADLINE_PRACTICE_BRANCHES[outcome.choice],
      subline: `${RESULT_TITLES[outcome.dealStatus]} · vs. ${outcome.game.opponent}`,
      teamName: team, seasonLabel: "Deadline Practice", weekLabel: `Rules ${criteriaVersion}`,
      stats: [
        { label: "Simulated score", value: `${outcome.game.score}–${outcome.game.opponentScore}` },
        { label: "Cap room", value: currency.format(outcome.capAfterDecision) },
        { label: "Second-round pick", value: outcome.objectives.keptSecondRoundPick ? "Kept" : "Traded" }
      ]
    });
    const url = URL.createObjectURL(await rasterizeMomentCard(svg));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${caseId}-${outcome.choice}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (shareChoice.value === outcome.choice) shareStatus.textContent = "Replay card downloaded.";
  } catch {
    if (shareChoice.value === outcome.choice) shareStatus.textContent = "The card could not be downloaded. You can still copy the replay link.";
  } finally {
    button.disabled = false;
  }
});
