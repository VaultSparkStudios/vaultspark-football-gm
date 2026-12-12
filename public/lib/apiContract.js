const GET_PATHS = [
  "/api/injury-salary-claims",
  "/api/analytics",
  "/api/architect-thesis",
  "/api/backups",
  "/api/boxscore",
  "/api/calendar",
  "/api/calibration/jobs",
  "/api/combine/results",
  "/api/commissioner/lobby",
  "/api/compare/players",
  "/api/contracts/expiring",
  "/api/contracts/negotiations",
  "/api/depth-chart",
  "/api/deadline-practice",
  "/api/decision-archive",
  "/api/draft",
  "/api/facilities",
  "/api/fan-sentiment",
  "/api/franchise-moment",
  "/api/free-agency/market",
  "/api/free-agents",
  "/api/gm-decision",
  "/api/gm-legacy",
  "/api/history/player",
  "/api/history/team",
  "/api/jobs/simulate",
  "/api/mentorship",
  "/api/news",
  "/api/observability",
  "/api/offseason/pipeline",
  "/api/owner",
  "/api/picks",
  "/api/player",
  "/api/players/search",
  "/api/qa/season",
  "/api/realism/verify",
  "/api/records/franchise",
  "/api/retired",
  "/api/rewind",
  "/api/rivalry",
  "/api/roster",
  "/api/coaching-market",
  "/api/press-conference",
  "/api/saves",
  "/api/schedule",
  "/api/scouting",
  "/api/season-arcs",
  "/api/settings",
  "/api/setup/init",
  "/api/snapshot/export",
  "/api/speedrun/leaderboard",
  "/api/speedrun/status",
  "/api/staff",
  "/api/stat-leaders",
  "/api/state",
  "/api/system/persistence",
  "/api/tables/player-career",
  "/api/tables/player-season",
  "/api/tables/team-season",
  "/api/team-archetypes",
  "/api/time-capsule",
  "/api/trade-offers",
  "/api/transactions",
  "/api/what-if-replay"
];

const POST_PATHS = [
  "/api/injury-salary-claims/offer",
  "/api/advance-week",
  "/api/architect-thesis",
  "/api/backups/before-transfer",
  "/api/backups/delete",
  "/api/backups/load",
  "/api/brand-identity",
  "/api/calibration/jobs",
  "/api/career",
  "/api/combine/run",
  "/api/deadline-practice",
  "/api/commissioner/advance",
  "/api/commissioner/create",
  "/api/commissioner/intent",
  "/api/commissioner/join",
  "/api/commissioner/ready",
  "/api/contracts/fifth-year-option",
  "/api/contracts/franchise-tag",
  "/api/contracts/negotiate",
  "/api/contracts/resign",
  "/api/contracts/restructure",
  "/api/control-team",
  "/api/depth-chart",
  "/api/draft/cpu",
  "/api/draft/on-clock-trade",
  "/api/draft/prepare",
  "/api/draft/user-pick",
  "/api/facilities/invest",
  "/api/free-agency/offer",
  "/api/history/retire-jersey",
  "/api/injuries/rehab-plan",
  "/api/jobs/simulate",
  "/api/mentorship",
  "/api/new-league",
  "/api/offseason/advance",
  "/api/onboarding/start-scenario",
  "/api/owner",
  "/api/coaching-market",
  "/api/players/body-program",
  "/api/practice-squad",
  "/api/press-conference",
  "/api/release",
  "/api/retirement/override",
  "/api/rewind/delete",
  "/api/rewind/restore",
  "/api/rewind/snapshot",
  "/api/roster/designation",
  "/api/roster/elevation-preview",
  "/api/roster/elevation",
  "/api/saves/delete",
  "/api/saves/load",
  "/api/saves/save",
  "/api/scouting/allocate",
  "/api/scouting/lock-board",
  "/api/settings",
  "/api/sign",
  "/api/situational-calls",
  "/api/snapshot/import",
  "/api/snapshot/inspect",
  "/api/speedrun/abandon",
  "/api/speedrun/check",
  "/api/speedrun/start",
  "/api/speedrun/submit",
  "/api/staff",
  "/api/trade",
  "/api/trade-offers",
  "/api/trade/evaluate",
  "/api/waiver-claim"
];

const DELETE_PATHS = ["/api/commissioner/lobby"];
const ADAPTER_STORAGE_PREFIXES = ["/api/backups", "/api/commissioner", "/api/rewind", "/api/saves", "/api/speedrun"];
const RUNTIME_PREFIXES = ["/api/setup", "/api/system"];

const SUCCESS_SHAPES = Object.freeze({
  "GET /api/deadline-practice": { required: ["ok", "briefing"] },
  "GET /api/decision-archive": { required: ["ok", "year", "years", "transactions", "pickOutcomes", "draftHistory", "architectLedger"] },
  "POST /api/deadline-practice": { required: ["ok", "briefing", "receipt"] },
  "GET /api/gm-legacy": { required: ["ok", "legacy", "raw"] },
  "GET /api/architect-thesis": { required: ["ok", "thesis"] },
  "POST /api/architect-thesis": { required: ["ok", "thesis", "state"] },
  "POST /api/onboarding/start-scenario": { required: ["ok", "receipt", "state"] },
  "GET /api/rivalry": { required: ["ok"], anyOf: ["rivalry", "rivalries"] },
  "POST /api/combine/run": { required: ["ok", "results", "count"] },
  "GET /api/combine/results": { required: ["ok", "summary", "hasResults"] },
  "POST /api/commissioner/create": { required: ["ok", "lobby"] },
  "GET /api/commissioner/lobby": { required: ["ok", "lobby"] },
  "POST /api/commissioner/join": { required: ["ok", "lobby"] },
  "POST /api/commissioner/ready": { required: ["ok", "allReady", "lobby"] },
  "POST /api/commissioner/intent": { required: ["ok", "intent", "lobby"] },
  "POST /api/commissioner/advance": { required: ["ok", "intentResults", "state", "lobby"] },
  "DELETE /api/commissioner/lobby": { required: ["ok"] },
  "GET /api/facilities": { required: ["ok", "teamId", "year", "cash", "allowance", "facilities"] },
  "POST /api/facilities/invest": { required: ["ok", "facility", "from", "to", "cost", "state"] },
  "GET /api/fan-sentiment": { required: ["ok", "teamId", "fanSentiment"] },
  "GET /api/stat-leaders": { required: ["ok", "year", "leaders"] },
  "GET /api/mentorship": {
    required: [
      "ok", "teamId", "editable", "revision", "fingerprint", "assignments",
      "pairs", "eligibleMentors", "eligibleMentees", "focuses", "budget",
      "history", "dissolutions"
    ]
  },
  "POST /api/mentorship": { required: ["ok", "state"] },
  "POST /api/brand-identity": { required: ["ok", "teamId", "brandOverride", "state"] },
  "POST /api/situational-calls": { required: ["ok", "teamId", "situationalCalls", "state"] },
  "GET /api/rewind": { required: ["ok", "snapshots"] },
  "POST /api/rewind/snapshot": { required: ["ok", "entry", "snapshots"] },
  "POST /api/rewind/restore": { required: ["ok", "state"] },
  "POST /api/rewind/delete": { required: ["ok", "snapshots"] },
  "POST /api/speedrun/start": { required: ["ok", "challenge"] },
  "GET /api/speedrun/status": { required: ["ok", "challenge", "leagueMeta"] },
  "POST /api/speedrun/check": { required: ["ok", "complete", "challenge"] },
  "POST /api/speedrun/abandon": { required: ["ok"] },
  "GET /api/speedrun/leaderboard": { required: ["ok", "entries"] },
  "POST /api/speedrun/submit": { required: ["ok", "rank", "totalEntries", "entry"] }
});

export function normalizeApiContractPath(value) {
  const path = String(value || "").split("?")[0].replace(/\/+$/, "");
  return path || "/";
}

export function apiContractKey(method, path) {
  return String(method || "GET").toUpperCase() + " " + normalizeApiContractPath(path);
}

function authorityFor(path) {
  if (ADAPTER_STORAGE_PREFIXES.some((prefix) => path.startsWith(prefix))) return "adapter-storage";
  if (RUNTIME_PREFIXES.some((prefix) => path.startsWith(prefix))) return "runtime";
  return "game-session";
}

function responseShapeFor(method, path) {
  const resource = path.replace(/^\/api\/?/, "").replace(/\//g, ".") || "root";
  const operation = method === "GET" ? "read" : method === "DELETE" ? "delete" : "mutation";
  return resource + "." + operation;
}

function makeContract(method, path) {
  const key = apiContractKey(method, path);
  return Object.freeze({
    method,
    path,
    key,
    authority: authorityFor(path),
    mutability: method === "GET" ? "read" : "write",
    responseShapeId: responseShapeFor(method, path),
    successShape: Object.freeze({
      required: Object.freeze([...(SUCCESS_SHAPES[key]?.required || [])]),
      anyOf: Object.freeze([...(SUCCESS_SHAPES[key]?.anyOf || [])])
    })
  });
}

export const API_CONTRACT = Object.freeze([
  ...GET_PATHS.map((path) => makeContract("GET", path)),
  ...POST_PATHS.map((path) => makeContract("POST", path)),
  ...DELETE_PATHS.map((path) => makeContract("DELETE", path))
].sort((left, right) => left.key.localeCompare(right.key)));

const API_CONTRACT_BY_KEY = new Map(API_CONTRACT.map((entry) => [entry.key, entry]));

export function getApiContract(method, path) {
  return API_CONTRACT_BY_KEY.get(apiContractKey(method, path)) || null;
}

export function assertApiContract(method, path) {
  const contract = getApiContract(method, path);
  if (!contract) {
    throw new Error("Undeclared browser API contract: " + apiContractKey(method, path));
  }
  return contract;
}

export function assertApiContractResponse(method, path, payload) {
  const contract = assertApiContract(method, path);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Invalid API response for " + contract.key + ": expected a JSON object.");
  }
  if (payload.ok === false) return payload;
  const missing = contract.successShape.required.filter((field) => !(field in payload));
  if (missing.length) {
    throw new Error(
      "Invalid API response for " + contract.key + " (" + contract.responseShapeId
      + "): missing " + missing.join(", ") + "."
    );
  }
  if (contract.successShape.anyOf.length && !contract.successShape.anyOf.some((field) => field in payload)) {
    throw new Error(
      "Invalid API response for " + contract.key + " (" + contract.responseShapeId
      + "): expected one of " + contract.successShape.anyOf.join(", ") + "."
    );
  }
  return payload;
}
