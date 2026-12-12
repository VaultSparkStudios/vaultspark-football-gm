export const DEADLINE_PRACTICE_CASE = "deadline-practice-v1";
export const DEADLINE_PRACTICE_CRITERIA = "1.0";
export const DEADLINE_PRACTICE_BRANCHES = Object.freeze({
  buy: "Buy at the asking price",
  counter: "Counter the offer",
  hold: "Keep your picks"
});

export function practiceBuildRevision(value) {
  return typeof value === "string" && /^[a-f0-9]{40}$/i.test(value) ? value.toLowerCase() : null;
}

export function deadlineReplayUrl(location, choice, revision) {
  if (typeof choice !== "string" || !Object.hasOwn(DEADLINE_PRACTICE_BRANCHES, choice)) throw new Error("Choose a deadline branch to share.");
  const url = new URL(location);
  url.search = "";
  url.searchParams.set("practice", DEADLINE_PRACTICE_CASE);
  url.searchParams.set("rules", DEADLINE_PRACTICE_CRITERIA);
  url.searchParams.set("branch", choice);
  const build = practiceBuildRevision(revision);
  if (build) url.searchParams.set("build", build);
  url.hash = "deadline-practice";
  return url.href;
}

export function readDeadlineReplay(location) {
  const { searchParams } = new URL(location);
  const fields = ["practice", "rules", "branch", "build"];
  if (!searchParams.has("practice") || fields.some(field => searchParams.getAll(field).length > 1)) return null;
  const choice = searchParams.get("branch");
  if (!Object.hasOwn(DEADLINE_PRACTICE_BRANCHES, choice)) return null;
  return { caseId: searchParams.get("practice"), criteriaVersion: searchParams.get("rules"), choice,
    revision: practiceBuildRevision(searchParams.get("build")) };
}

export function compareToHolding(outcome, hold) {
  if (!hold || outcome.choice === "hold") return null;
  const margin = game => game.score - game.opponentScore;
  return { capChange: outcome.capAfterDecision - hold.capAfterDecision, marginChange: margin(outcome.game) - margin(hold.game) };
}
