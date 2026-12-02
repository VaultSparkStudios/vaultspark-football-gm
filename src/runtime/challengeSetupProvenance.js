import { resolveLeagueSettings, SETUP_QUICK_STARTS } from "../config/leagueSetup.js";
import { CHALLENGE_SETUP_VERSION } from "../../public/lib/challengeCodes.js";
export { CHALLENGE_SETUP_VERSION };

// Comparison provenance for the self-reported weekly board, not anti-cheat.
// Use the same complete setup as Balanced Quick Start, never a second preset.
export const CHALLENGE_SETUP_SELECTIONS = Object.freeze({ ...SETUP_QUICK_STARTS.balanced.selections });
const NON_GAMEPLAY_SETTINGS = new Set(["onboardingCompleted", "archivePlayByPlayGames"]);

function gameplaySignature(settings) {
  const resolved = resolveLeagueSettings(settings, settings);
  return JSON.stringify(Object.keys(resolved).filter((key) => !NON_GAMEPLAY_SETTINGS.has(key)).sort()
    .map((key) => [key, resolved[key]]));
}

const BASELINE_SIGNATURE = gameplaySignature(resolveLeagueSettings(CHALLENGE_SETUP_SELECTIONS));

function usesChallengeSetup(session) {
  return session.mode === CHALLENGE_SETUP_SELECTIONS.mode
    && session.league?.customSetupInputs !== true
    && gameplaySignature(session.getLeagueSettings()) === BASELINE_SIGNATURE
    && session.league?.commissionerLobby !== true;
}

/** Called only when the initial scenario is applied, never on restore. */
export function recordChallengeSetup(session) {
  if (session.league.challengeSetup != null) return;
  const eligible = usesChallengeSetup(session);
  session.league.challengeSetup = {
    version: CHALLENGE_SETUP_VERSION,
    seed: session.rngStreams?.baseSeed ?? null,
    startYear: session.startYear,
    teamId: session.controlledTeamId,
    eligible,
    reason: eligible ? null : "different-settings"
  };
}

export function invalidateChallengeSetup(session, reason) {
  const setup = session.league?.challengeSetup;
  if (setup?.eligible === true) {
    setup.eligible = false;
    setup.reason = reason;
  }
}

export function challengeGameplaySettingsChanged(previous, next) {
  return gameplaySignature(previous) !== gameplaySignature(next);
}

/** Missing old-save evidence stays unranked; loading never manufactures it. */
export function getChallengeSetupEligibility(session) {
  const setup = session.league?.challengeSetup;
  if (!setup || setup.version !== CHALLENGE_SETUP_VERSION) return { version: CHALLENGE_SETUP_VERSION, eligible: false, reason: "legacy-setup" };
  if (setup.eligible !== true) return { ...setup, eligible: false, reason: setup.reason || "different-settings" };
  if (setup.seed !== session.rngStreams?.baseSeed || setup.startYear !== session.startYear || setup.teamId !== session.controlledTeamId) {
    return { ...setup, eligible: false, reason: "different-club" };
  }
  if (!usesChallengeSetup(session)) return { ...setup, eligible: false, reason: "different-settings" };
  return { ...setup };
}
