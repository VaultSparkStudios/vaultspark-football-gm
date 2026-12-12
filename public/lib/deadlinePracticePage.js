import { createApiClient } from "./api/createApiClient.js";
import { browserStorage } from "./browserStorage.js";

const api = createApiClient();
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const endpoint = "/api/deadline-practice";
const byId = id => document.getElementById(id);
const storage = browserStorage();
const buttons = [...document.querySelectorAll("[data-deadline-choice]")];
const launch = byId("loadDeadlinePractice");
const status = byId("deadlinePracticeStatus");
const outcomes = new Map();
let caseId = null;
let criteriaVersion = null;
let storageKey = null;
const RESULT_TITLES = { accepted: "Deal accepted", rejected: "Counter declined", held: "Held your picks" };
const CHECKS = [
  ["addedDefender", "Added the defender"],
  ["wonGame", "Won the next game"],
  ["keptSecondRoundPick", "Kept the second-round pick"],
  ["keptCapRoom", "Kept all starting cap room"]
];

function renderOutcomes() {
  const cards = [...outcomes.values()].map(outcome => {
    const card = document.createElement("article");
    card.className = "deadline-result-card";
    const title = document.createElement("h4");
    title.textContent = RESULT_TITLES[outcome.dealStatus];
    const summary = document.createElement("p");
    summary.textContent = `Cap space ${currency.format(outcome.capAfterDecision)}. ${outcome.pick.year} Round ${outcome.pick.round} pick belongs to ${outcome.pick.owner}.`;
    const score = document.createElement("p");
    score.textContent = `${outcome.game.score}–${outcome.game.opponentScore} vs. ${outcome.game.opponent}.`;
    const objectives = document.createElement("ul");
    for (const [key, label] of CHECKS) {
      const row = document.createElement("li");
      row.textContent = `${label} · ${outcome.objectives[key] ? "Yes" : "No"}`;
      objectives.append(row);
    }
    card.append(title, summary, score, objectives);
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
    CHECKS.every(([key]) => typeof receipt.objectives?.[key] === "boolean");
}

function restoreOutcomes() {
  if (!storageKey) return;
  try {
    const prior = JSON.parse(storage?.getItem(storageKey) || "[]");
    for (const row of prior) {
      if (!buttons.some(button => row?.choice === button.dataset.deadlineChoice) || !validReceipt(row, row.choice)) continue;
      outcomes.set(row.choice, row);
    }
  } catch { /* The exercise also works without storage. */ }
}

launch.addEventListener("click", async () => {
  launch.disabled = true;
  status.textContent = "Loading the practice league…";
  try {
    const { briefing } = await api(endpoint, { timeoutMs: 45_000 });
    const build = document.querySelector('meta[name="vsfgm-source-revision"]')?.content;
    caseId = briefing.caseId;
    criteriaVersion = briefing.criteriaVersion;
    storageKey = criteriaVersion && /^[a-f0-9]{40}$/i.test(build) ? `${caseId}:${criteriaVersion}:${build}` : null;
    byId("deadlinePracticeTeams").textContent = `${briefing.team} and ${briefing.rival}`;
    const owner = briefing.ownerMandate ? ` Owner mandate: ${briefing.ownerMandate.replaceAll("-", " ")}.` : "";
    byId("deadlinePracticeBriefing").textContent = `The offer from ${briefing.rival} includes ${briefing.player.name}, a ${briefing.player.age}-year-old defensive lineman rated ${briefing.player.overall}. The deal drops your cap room from ${currency.format(briefing.capBefore)} to ${currency.format(briefing.capWithOffer)}. ${briefing.extension.name} is in the last year of his contract.${owner}`;
    buttons[0].textContent = `Trade a Round ${briefing.rounds.buy} pick`;
    buttons[1].textContent = `Counter with Round ${briefing.rounds.counter}`;
    restoreOutcomes();
    renderOutcomes();
    byId("deadlinePracticeOffer").hidden = false;
    launch.hidden = true;
    byId("deadlinePracticeTeams").focus();
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message;
    launch.disabled = false;
  }
});

for (const button of buttons) {
  button.addEventListener("click", async () => {
    const choice = button.dataset.deadlineChoice;
    for (const item of buttons) item.disabled = true;
    status.textContent = "Evaluating the decision and playing the next game…";
    try {
      const { receipt } = await api(endpoint, { method: "POST", body: { choice }, timeoutMs: 45_000 });
      if (!validReceipt(receipt, choice)) throw new Error("The result could not be matched to this practice case. Refresh and try again.");
      outcomes.set(choice, receipt);
      if (storageKey) {
        try { storage?.setItem(storageKey, JSON.stringify([...outcomes.values()])); } catch {}
      }
      renderOutcomes();
      status.textContent = "Your branch result is ready.";
      byId("deadlineResultsHeading").focus();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      for (const item of buttons) item.disabled = false;
    }
  });
}
