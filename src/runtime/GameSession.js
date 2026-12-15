import { validateSnapshotAdmittedInjuryPayroll,previewAdmittedRegularAccrual,commitAdmittedRegularAccrual } from '../domain/admittedInjuryPayroll.js';
import { recordAdmittedPensionGameService } from '../domain/pensionService.js';
import {previewRegularMedicalRecovery,applyRegularMedicalRecovery} from '../domain/regularMedicalRecovery.js';
import {startOffseasonMedicalCalendar,advanceOffseasonMedicalCalendar,validateSnapshotOffseasonMedicalCalendar} from '../domain/offseasonMedicalCalendar.js';

import { teamLabel } from "../domain/teamLabel.js";
import { restoreNumericCoverage, numericCoverageCheckpoint, summarizeNumericCoverage } from "../stats/numericIntegrityCoverage.js";
import { challengeGameplaySettingsChanged, invalidateChallengeSetup } from "./challengeSetupProvenance.js";
import { recordDevelopmentInjury } from "../domain/livingPotential.js";
import { playerAppearance, playerFrame } from "../domain/playerIdentity.js";
import { fictionalPlayerBirthplace } from "../domain/playerBirthplace.js";
import { ensurePlayerVisualIdentity, validateSnapshotVisualIdentity } from "../domain/playerVisualIdentity.js";
import { resolvePlayerMeasurements } from "../domain/playerMeasurements.js";
import { buildFrameNorms, buildWorkoutNorms, frameInjuryFactor, physicalCard } from "../domain/physicalProfile.js";
import { setPlayerBodyProgram } from "../domain/bodyProgram.js";
import { playerLifeFor } from "../domain/playerLife.js";
import { validatePracticeSquadAddition, selectEligiblePracticeSquad, practiceEligibilityGroup } from "../domain/practiceSquadEligibility.js";
import { practiceSalaryForSeason } from '../data/nflPracticeSalary.js';
import { transitionReserveList, validateReserveListState, resetReserveListsForYear, describeReserveReturn } from '../domain/reserveLists.js';
import { footballGameMedicalWeek } from '../domain/footballGameReference.js';
import { activatePracticePlayer,validateSnapshotPracticeContracts,buildPracticeContract } from '../domain/practiceContracts.js';
import { validateSnapshotStandardElevations,standardElevationRosterRefusal,recordElevationPracticeRejoin,recordPermanentElevationActivation,recordElevationActiveRelease,standardElevationGame,previewStandardElevation,declareStandardElevation,pendingStandardElevation,standardElevationPracticeEligibility } from '../domain/standardElevations.js';
import { previewCpuStandardElevations } from '../engine/cpuStandardElevations.js';
import { recordElevationFootballInjury,elevationInjuryReleaseRefusal,assertAnnualElevationInjuryContractTransition } from '../domain/elevationInjuryPay.js';
import { advancePreRolloverMedicalCalendar } from '../domain/preRolloverMedicalCalendar.js';
import {previewInjuryClaimNegotiation,offerInjuryClaimSettlement,settleCpuInjuryClaims} from '../domain/injuryClaimNegotiation.js';
import { validateSnapshotPostseasonRecovery, previewPostseasonClubAvailability, finishPostseasonRecovery } from '../domain/postseasonMedicalClock.js';
import { validateSnapshotAdmittedInjuryContinuations } from '../domain/admittedInjuryContinuation.js';
import { previewRegularInjuryAccrual,commitRegularInjuryAccrual } from '../domain/regularInjuryAccrual.js';
import { validateActiveInactiveHistory, priorActiveInactiveGames } from '../domain/activeInactiveHistory.js';
import { postseasonElevationSalaryForSeason } from '../data/nflPostseasonSalary.js';
import { admitUndraftedFreeAgents } from '../domain/undraftedFreeAgency.js';
import { DRAFT_COHORT_POLICY, draftCohortSize, validateDraftCohortPolicy } from '../domain/draftCohort.js';
import { generatePlayerWorkout } from "../domain/playerWorkouts.js";
import { legacySalaryCapModel, salaryCapForSeason, financialYearForLeague, openNextFinancialYear } from "../data/nflSalaryCap.js";
import {
  COACHING_TENDENCY_ARCHETYPES,
  CONTRACT_RULES,
  ROSTER_STRUCTURE,
  DEPTH_CHART_ROLE_NAMES,
  GAME_NAME,
  POSITION_MAX_AGE_LIMITS,
  TEAM_STRATEGY_PRESETS,
  ROSTER_TEMPLATE,
  FULL_ROSTER_TEMPLATE
} from "../config.js";
import {
  DEFAULT_LEAGUE_SETTINGS,
  DIFFICULTY_PRESETS,
  ERA_PROFILES,
  FRANCHISE_ARCHETYPES,
  getLeagueConfigCatalog,
  getLeagueConfigSummary,
  resolveLeagueSettings,
  RULES_PRESETS,
  CHALLENGE_MODES
} from "../config/leagueSetup.js";
import {
  applyFifthYearOption,
  applyFranchiseTag,
  buildContract,
  contractMarketOptions,
  contractBaseMinimum,
  computeReleaseDeadCap,
  marketSalaryForOverall,
  normalizeContract,
  restructureContract
} from "../domain/contracts.js";
import { createDraftClass, createZeroedSeasonStats, generatePersonName, jerseyNumberForPlayer } from "../domain/playerFactory.js";
import {
  createLeagueBase,
  createTeamSeasonState,
  ensureTeamIdentity,
  getAllTeamPlayers,
  getRosterCandidates,
  getTeamPlayers,
  initializeLeagueRoster,
  recalculateAllTeamRatings,
  resetTeamSeasonState
} from "../domain/teamFactory.js";
import {
  applyAgingProgressionAndRetirements,
  applyCapRollover,
  expireContracts,
  normalizeRosterSlots,
  runFreeAgencyBackstop,
  replenishCpuPracticeSquads,
  rosterDepthShortfalls,
  reconcileLegacyCapBoundary
} from "../engine/offseasonSimulator.js";
import { buildOffseasonDevelopmentReport } from "../engine/offseasonDevelopmentReport.js";
import { enforceRosterAndCapCompliance, capSpaceForTeam } from "../engine/capCompliance.js";
import {
  FOURTH_DOWN_POSTURES,
  TWO_MINUTE_POSTURES,
  normalizeSituationalCalls
} from "../engine/situationalCalls.js";
import {
  buildMeritAdjustedRoomShares,
  buildTeamUsageProfile,
  resolveDepthChartRoomShares,
  rotationMeritScore
} from "../engine/depthChartUsage.js";
import { coverageDepthRating, positionRatingKeys, GROWTH_WINDOW_MAX_AGE, PLAYER_DEVELOPMENT_PROFILE } from "../domain/ratings.js";
import { playerAttributeSummary } from "../domain/attributeCategories.js";
import { buildPositionEvaluation, positionEvaluationRatings } from "../domain/positionEvaluation.js";
import { playingStyleFor } from "../domain/playingStyle.js";
import {
  DEVELOPMENT_ENVIRONMENT_PROFILE,
  developmentEnvironmentTilt,
  measureDevelopmentCentres
} from "../domain/developmentEnvironment.js";
import {
  FACILITY_INVESTMENT_PROFILE,
  FACILITY_KEYS,
  applyFacilityInvestment,
  evaluateFacilityInvestment,
  facilityAllowanceState,
  facilityInvestmentQuote,
  facilityUpkeepCost,
  isFacilityKey,
  totalFacilityUpkeep
} from "../domain/facilityInvestment.js";
import {
  TICKET_DEMAND_PROFILE,
  measureTicketPriceCentre,
  optimalTicketPrice,
  ticketDemandFactor,
  ticketPriceFanInterestDelta
} from "../domain/ticketDemand.js";
import {
  measureOwnerOperatingLiquidity,
  operatingLiquidityPressure
} from "../domain/ownerEconomy.js";
import { runFacilityInvestmentRound } from "../engine/facilityMarket.js";
import {
  defaultDepthChartForTeam,
  evaluateTradeValue,
  isTradeValueAcceptable,
  roleRetentionProfile,
  sortPlayersForDepth,
  strategyPresetForTeam
} from "../engine/aiTeamStrategy.js";
import {
  createPostseasonState,
  nextPostseasonGame,
  postseasonResultFromState,
  simulateNextPostseasonGame,
  sortStandings
} from "../engine/seasonSimulator.js";
import { simulateRegularSeasonWeek } from "../engine/weeklySimulator.js";
import { MatchReadinessError } from "../sport/matchReadiness.js";
import { StatBook } from "../stats/statBook.js";
import { DEFENSIVE_AV_POSITIONS } from "../stats/approximateValue.js";
import { championScoreline } from "../stats/scoreline.js";
import { topGamePerformer } from "../stats/gameImpact.js";
import {
  applySeasonRealismCalibration,
  buildCareerCalibrationSnapshot,
  buildPositionCalibrationSnapshot
} from "../stats/realismCalibrator.js";
import { PFR_RECENT_WEIGHTED_PROFILE } from "../stats/profiles/pfrRecentWeightedProfile.js";
import { PFR_CAREER_WEIGHTED_PROFILE } from "../stats/profiles/pfrCareerWeightedProfile.js";
import { attachTrend, generateGMReportCard } from "../stats/gmReportCard.js";
import {
  appendProgressionHistory,
  buildRosterWindowMap,
  buildProgressionParityReceipt,
  scanFiniteSimulationState,
  summarizeLeagueProgression
} from "../stats/progressionParity.js";
import { clamp, derivedRng } from "../utils/rng.js";
import { RNGStreams } from "../utils/rngStreams.js";
import { createSessionModules } from "./modules/sessionModules.js";
import { createServices } from "./services/index.js";
import { architectLedgerForTeam } from "./architectLedger.js";
import { archivedDecisionVolumes, archiveCoachingDecision, archiveLineupDecision, archiveTradeDecision, involvesClub,
  isCoachingDecision, isDecisionTrade, lineupGameUsage, recordLineupGameUsage } from "./dynastyDecisionArchive.js";
import { getArchitectThesis, setArchitectThesis } from "../engine/architectThesis.js";
import { buildArchitectMasteryPortfolio } from "../engine/architectMasteryPortfolio.js";
import {
  buildArchitectFocusReview,
  captureArchitectFocusBaseline
} from "../engine/architectFocusReview.js";
import { LATEST_SNAPSHOT_SCHEMA_VERSION } from "./snapshotMigration.js";
import { compactSnapshotStats, expandSnapshotStats } from "./statSnapshot.js";
import { compactSnapshotMeasurementProvenance, expandSnapshotMeasurementProvenance } from './measurementProvenanceSnapshot.js';
import { compactSnapshotPensionService, expandSnapshotPensionService } from './pensionServiceSnapshot.js';
import {compactSnapshotIdentityMetadata,expandSnapshotIdentityMetadata} from './identityMetadataSnapshot.js';
import {
  advanceInjuryRecovery,
  teamRecoveryModifiers,
  getInjuryReport,
  rollGameInjuries,
  setPlayerRehabPlan
} from "../engine/injurySystem.js";
import {
  reportWeeklyResults,
  capturePlayerMilestoneStats,
  reportPlayerMilestones,
  reportStreaks,
  reportSignificantInjury,
  reportRehabClearance,
  reportOwnerUltimatum,
  reportInboundTradeOffer,
  reportFreeAgencyOutbid,
  reportMilestone,
  reportOffseasonDevelopment
} from "../engine/beatReporter.js";
import { recordWeekRivalries } from "../engine/rivalryDNA.js";
import { buildPreseasonPredictions, gradeTimeCapsule } from "../engine/timeCapsule.js";
import { buildGmReputationProfile, computeGmLegacyScore, getGmBenefits, getGmPersonaArc, updateGmLegacyAfterSeason, initGmLegacy } from "../engine/gmLegacyScore.js";
import { applyAdaptiveDifficultyAfterSeason } from "../engine/adaptiveDifficulty.js";
import { getCapAlerts } from "../engine/capAlerts.js";
import { getStartScenarioPlan, validateStartScenario } from "../../public/lib/startScenarioContract.js";
import { generatePressConference } from "../engine/pressConference.js";
import { runNarrativeChecks } from "../engine/narrativeEvents.js";
import { getOpenThreads, resolveThreads as resolveContinuityThreads } from "../engine/continuityLedger.js";
import { fanApprovalLabel, getFanSentiment, updateFanSentiment } from "../engine/fanSentiment.js";
import {
  applyMentorshipBonuses,
  assignMentorshipCovenant,
  clearMentorshipCovenant,
  getMentorshipState
} from "../engine/veteranMentorship.js";
import { enrichGmDecisionQueue, getGmCommitmentState, latestGmDecision, resolveGmDecisionCommitments } from "../engine/gmDecisionConsequences.js";
import { applyWeeklyOwnerConfidence, getOwnerConfidenceSummary, resolveCareerStakes } from "../engine/ownerConfidence.js";
import { beginTenureFromOffer, buildGmCareerView, endTenure, ensureGmCareer, isGmDismissed, recordOwnerWarning, reviewGmSeason, tenureSeasons } from "../engine/gmCareer.js";
import { generateInboundTradeOffers, getInboundTradeOffers, respondToInboundTradeOffer } from "../engine/rivalTradeOffers.js";
import { runCpuOffseasonTradeMarket, runCpuTradeMarket } from "../engine/cpuTradeMarket.js";
import { findComparables } from "../engine/playerComparables.js";
import { buildSeasonLuck } from "../engine/seasonLuck.js";
import { appendCounterPick, buildOnClockFingerprint, buildOnClockTradeOffers } from "../engine/onClockTradeMarket.js";
import { generateGmDecisions } from "../engine/gmDecisionAuthority.js";
import { answerPressQuestion, getPendingPressQuestion, getPressReceipts } from "../engine/pressRoom.js";
import { buildCoachingMarket, fireCoach, getCoachingMarketReceipts, hireCoach } from "../engine/coachingMarket.js";
import { initCoachingTree, registerRootHeadCoach } from "../engine/coachingTree.js";
import { derivedStaffRng, staffSeedKey } from "../engine/staffGeneration.js";
import { ensureLeagueIdentity } from "../domain/leagueIdentity.js";
import { applyArchiveRetention, pruneWeeklyHistory, toLeanWeekResult } from "./weekResultProjection.js";
import { consumePendingWeeklyTactic } from "./weeklyTactic.js";
import { playerServiceCount, validateSnapshotPlayerService } from '../domain/playerService.js';
import { pensionServiceCount } from '../domain/pensionService.js';
import { buildWhatIfReplay } from "../engine/whatIfReplay.js";
import { buildLeagueLens, buildSeasonRecordBook } from "../stats/leagueLens.js";
import { buildOperatingStatement } from "../domain/operatingStatement.js";
import { getSportRules } from "../sport/registry.js";
import {
  calendarPhase,
  calendarPhaseWeekLimit,
  firstOffseasonStageId,
  nextCalendarPhaseId,
  nextOffseasonStageId,
  offseasonStage,
  offseasonStageIds,
  seasonOpeningPhaseId,
  terminalOffseasonStageId
} from "../sport/calendarContract.js";
import { FOOTBALL_RULES } from "../sport/football/rules.js";
import { deriveSessionGmArchetype } from "../engine/gmArchetype.js";
import { clubScoutedRead, clubScoutingAccuracy, draftReadValue } from "../engine/cpuDraftScouting.js";
import {
  agentSummary,
  ensureContractAgent,
  evaluateCanonicalAgentOffer,
  recordCanonicalAgentAcceptance
} from "../engine/playerAgentAI.js";

const TABLE_CATEGORIES = ["passing", "rushing", "receiving", "defense", "blocking", "kicking", "punting", "snaps"];
const MAX_ACTIVE_ROSTER = 53;
const MAX_PRACTICE_SQUAD = 16;
// Free agents at or above this overall are market property (S62): they sign
// through the competing-offer market, never through instant or greedy paths.
const PREMIUM_FA_OVERALL = 74;
// Bidding waves in the offseason free-agency window (S67). Three is enough for
// a market to visibly move without turning the offseason into a clicking chore:
// wave 1 is legal tampering and takes the headline names, waves 2-3 are where a
// patient GM finds value the contenders passed on.
const FREE_AGENCY_WAVES = 3;
// The real formula caps a club at four compensatory selections in a draft.
const COMP_PICKS_PER_TEAM_MAX = 4;
const COMP_PICK_QUALIFYING_NET = 350;
const PICK_ASSET_HORIZON_YEARS = 3;
const STAFF_ROLE_KEYS = [
  "headCoach",
  "offensiveCoordinator",
  "defensiveCoordinator",
  "scoutingDirector",
  "capAnalyst",
  "strengthCoach",
  "medicalDirector"
];
const CORE_STAFF_KEYS = ["headCoach", "offensiveCoordinator", "defensiveCoordinator"];

function normalizeCount(value, min, max, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(parsed)));
}

function normalizeSeasonType(value, fallback = "regular") {
  if (value === "regular" || value === "playoffs" || value === "all") return value;
  return fallback;
}

function teamById(league, teamId) {
  return league.teams.find((team) => team.id === teamId) || null;
}

function teamPlayersAll(league, teamId) {
  return getAllTeamPlayers(league, teamId).sort((a, b) => b.overall - a.overall);
}

function activeRosterPlayers(league, teamId) {
  return teamPlayersAll(league, teamId).filter((player) => (player.rosterSlot || "active") === "active");
}

function practicePlayers(league, teamId) {
  return teamPlayersAll(league, teamId).filter((player) => (player.rosterSlot || "active") === "practice");
}

function topRows(rows, limit = 10) {
  return rows.slice(0, limit);
}

function weekGameKey(homeTeamId, awayTeamId) {
  return `${homeTeamId}-${awayTeamId}`;
}

function pickDefined(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value != null));
}

function percentDrift(actual, target) {
  if (!Number.isFinite(target) || target === 0) {
    return Number.isFinite(actual) && actual === 0 ? 0 : 1;
  }
  return (actual - target) / target;
}

function driftStatus(absDrift, { warn = 0.12, fail = 0.25 } = {}) {
  if (absDrift >= fail) return "out-of-range";
  if (absDrift >= warn) return "watch";
  return "on-target";
}

function scoutingConfidence(pointsSpent, hasReveal, bonus = 0) {
  const base = hasReveal ? 58 : 32;
  return clamp(Math.round(base + pointsSpent * 1.9 + bonus), hasReveal ? 55 : 20, 99);
}

function rookieContract(round, overall, rng, options = {}) {
  const base = 4_900_000 - (round - 1) * 480_000;
  const salary = clamp(Math.round(base + overall * 11_000 + rng.int(-220_000, 220_000)), 850_000, 7_500_000);
  return buildContract({ overall, years: 4, salary, minSalary: 850_000, maxSalary: 7_500_000, ...options, rng });
}

function veteranContract(overall, rng, options = {}) {
  return buildContract({
    overall,
    years: rng.int(1, 4),
    minSalary: CONTRACT_RULES.minSalary,
    ...options,
    rng
  });
}

function randomInjuryType(rng) {
  return rng.pick(["ankle", "hamstring", "shoulder", "knee", "concussion", "wrist", "quad"]);
}

function randomSuspensionReason(rng) {
  return rng.pick(["conduct", "substance policy", "team discipline"]);
}

function schemeIdentityLabel(team) {
  const tendencyKey = team?.staff?.tendencyKey || "balanced";
  const passRate = team?.scheme?.passRate ?? 0.54;
  const aggression = team?.scheme?.aggression ?? 0.5;
  const offense =
    passRate >= 0.62 ? "air-raid" : passRate >= 0.57 ? "vertical-spread" : passRate <= 0.44 ? "ground-control" : "balanced";
  const defense = aggression >= 0.62 ? "pressure-front" : aggression <= 0.4 ? "contain-shell" : "multiple";
  return {
    offense,
    defense,
    tempo: passRate >= 0.58 ? "up-tempo" : "measured",
    tendencyKey
  };
}

function cultureIdentity(team, roster = []) {
  const chemistry = Number(team?.chemistry || 70);
  const ownerPatience = Number(team?.owner?.patience || 0.55);
  const hcDiscipline = Number(team?.staff?.headCoach?.discipline || 72);
  const avgAge = roster.length ? roster.reduce((sum, player) => sum + (player.age || 26), 0) / roster.length : 26;
  const avgMorale = roster.length ? roster.reduce((sum, player) => sum + (player.morale || 72), 0) / roster.length : 72;
  const identity =
    chemistry >= 82 && hcDiscipline >= 80
      ? "disciplined"
      : avgAge <= 24.7 && ownerPatience >= 0.62
        ? "developmental"
        : ownerPatience <= 0.35
          ? "urgent"
          : avgMorale >= 78
            ? "confident"
            : "balanced";
  return {
    identity,
    chemistry,
    avgAge: Number(avgAge.toFixed(1)),
    avgMorale: Number(avgMorale.toFixed(1)),
    pressure: Math.round((1 - ownerPatience) * 100)
  };
}

function teamWorldStateModifiers(team, roster = []) {
  const culture = team?.cultureProfile || cultureIdentity(team, roster);
  const owner = team?.owner || {};
  const staff = team?.staff || {};
  const scouting = staff.scoutingDirector || {};
  const medical = staff.medicalDirector || {};
  const strength = staff.strengthCoach || {};
  const capAnalyst = staff.capAnalyst || {};
  const analytics = Number(owner?.facilities?.analytics || 72);
  const rehab = Number(owner?.facilities?.rehab || 72);
  const patience = Number(owner?.patience || 0.55);
  const personality = owner?.personality || "legacy-builder";

  const scoutingWeeklyBonus = clamp(
    Math.round((Number(scouting.development || 72) - 72) / 9 + (analytics - 72) / 11 + (culture.identity === "developmental" ? 2 : 0)),
    -2,
    8
  );
  const moraleSwingMultiplier = Number(
    clamp(
      1 +
        (culture.identity === "urgent" ? 0.2 : 0) +
        (culture.identity === "confident" ? 0.08 : 0) -
        (culture.identity === "disciplined" ? 0.07 : 0) -
        (patience - 0.55) * 0.25,
      0.75,
      1.4
    ).toFixed(2)
  );
  const injuryChanceDelta = Number(
    (
      -(Number(medical.discipline || 72) - 72) * 0.0014 -
      (Number(strength.development || 72) - 72) * 0.0012 -
      (rehab - 72) * 0.0009 +
      (culture.identity === "urgent" ? 0.01 : 0) -
      (culture.identity === "disciplined" ? 0.008 : 0)
    ).toFixed(4)
  );
  const { extraRecoveryWeeks } = teamRecoveryModifiers(team);
  const negotiationLeverageDelta = Number(((Number(capAnalyst.discipline || 72) - 72) / 400).toFixed(3));
  const fanInterestWeeklyDelta = Number(
    (
      (personality === "win-now" ? 0.35 : personality === "legacy-builder" ? 0.18 : personality === "profit-first" ? 0.12 : 0) +
      (culture.identity === "confident" ? 0.18 : 0) -
      (culture.identity === "urgent" ? 0.14 : 0)
    ).toFixed(2)
  );

  return {
    culture,
    scoutingWeeklyBonus,
    moraleSwingMultiplier,
    injuryChanceDelta,
    extraRecoveryWeeks,
    negotiationLeverageDelta,
    fanInterestWeeklyDelta
  };
}

function averagePlayerRating(player, keys = [], fallback = 70) {
  if (!player) return fallback;
  const values = keys.map((key) => Number(player.ratings?.[key] ?? fallback)).filter(Number.isFinite);
  if (!values.length) return fallback;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function averageTopPlayers(roster = [], position, count, selector = (player) => player.overall || 70, fallback = 70) {
  const players = roster
    .filter((player) => player.position === position)
    .slice()
    .sort((a, b) => (selector(b) || fallback) - (selector(a) || fallback))
    .slice(0, count);
  if (!players.length) return fallback;
  return players.reduce((sum, player) => sum + selector(player), 0) / players.length;
}

function teamNeedMap(roster = []) {
  const counts = {};
  for (const player of roster) {
    if (player.status !== "active") continue;
    counts[player.position] = (counts[player.position] || 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(ROSTER_TEMPLATE).map(([position, target]) => [position, Math.max(0, target - (counts[position] || 0))])
  );
}

function scoutingInsightForProspect(team, roster, prospect) {
  const modifiers = teamWorldStateModifiers(team, roster);
  const fit = computeSchemeFit(prospect, team);
  const needs = teamNeedMap(roster);
  const need = needs[prospect.position] || 0;
  const staffBudget = Number(team?.owner?.staffBudget || 25_000_000);
  const budgetBonus = clamp((staffBudget - 25_000_000) / 20_000_000, -0.35, 1.25);
  const revealBonus = clamp(
    modifiers.scoutingWeeklyBonus * 0.014 + Math.max(0, fit - 72) * 0.0012 + need * 0.018 + budgetBonus * 0.03,
    -0.05,
    0.22
  );
  const noiseReduction = clamp(
    Math.round(Math.max(0, modifiers.scoutingWeeklyBonus) / 2.5 + (fit >= 80 ? 1 : 0) + Math.min(2, need)),
    0,
    4
  );
  const confidenceBonus = clamp(Math.round(modifiers.scoutingWeeklyBonus * 2 + (fit - 70) / 4 + need * 4), -8, 24);
  return {
    fit,
    need,
    fitLabel: fit >= 84 ? "ideal" : fit >= 74 ? "solid" : fit <= 64 ? "poor" : "neutral",
    needLabel: need >= 2 ? "priority" : need === 1 ? "depth" : "optional",
    revealBonus,
    noiseReduction,
    confidenceBonus
  };
}

// ── Draft-class reveal: position-weighted combine + investment-gated flags (S29) ──
// Audit fix: the combine grade used one flat drill formula for every position, and
// pro-days bumped every prospect's public grade by identical noise regardless of
// scouting spend — investment never paid off. Below, the combine grade is weighted
// by what actually predicts success at each position, and deep team investment
// unlocks interview/medical reads that stay private to the scouting team.

const COMBINE_WEIGHTS = {
  QB: { speed: 0.5, agility: 0.9, bench: 0.2, explosion: 0.4 },
  RB: { speed: 1.3, agility: 1.1, bench: 0.5, explosion: 1.1 },
  WR: { speed: 1.4, agility: 1.2, bench: 0.3, explosion: 1.3 },
  TE: { speed: 0.9, agility: 0.8, bench: 0.9, explosion: 1.0 },
  OL: { speed: 0.4, agility: 0.6, bench: 1.5, explosion: 0.5 },
  DL: { speed: 0.7, agility: 1.1, bench: 1.4, explosion: 0.7 },
  LB: { speed: 1.0, agility: 1.0, bench: 1.0, explosion: 0.9 },
  DB: { speed: 1.5, agility: 1.3, bench: 0.3, explosion: 1.1 },
  K: { speed: 0.2, agility: 0.2, bench: 0.1, explosion: 0.3 },
  P: { speed: 0.2, agility: 0.2, bench: 0.1, explosion: 0.3 }
};
const COMBINE_BASE = { speed: 10, agility: 4, bench: 0.5, vertical: 0.35, broad: 0.05 };

export function computeCombineGrade(prospect) {
  const combine = prospect.scouting?.combine;
  if (!combine) {
    const recordedGrade = prospect.scouting?.combineGrade;
    return recordedGrade !== null && recordedGrade !== undefined && recordedGrade !== ""
      && Number.isFinite(Number(recordedGrade)) && Number(recordedGrade) >= 45 && Number(recordedGrade) <= 99
      ? Number(recordedGrade) : null;
  }
  // A missing test is not a zero performance. Withhold the aggregate rather
  // than fabricate a measurement or present an incomplete grade as complete.
  if (["forty", "shuttle", "cone", "bench", "vertical", "broad"].some(key =>
    combine[key] === null || combine[key] === undefined || combine[key] === "" || !Number.isFinite(Number(combine[key])))) return null;
  const w = COMBINE_WEIGHTS[prospect.position] || COMBINE_WEIGHTS.WR;
  const speedScore = (5.2 - combine.forty) * COMBINE_BASE.speed * w.speed;
  const agilityScore = ((4.8 - combine.shuttle) + (8.1 - combine.cone)) * COMBINE_BASE.agility * w.agility;
  const benchScore = combine.bench * COMBINE_BASE.bench * w.bench;
  const explosionScore = (combine.vertical * COMBINE_BASE.vertical + combine.broad * COMBINE_BASE.broad) * w.explosion;
  return clamp(Math.round(50 + speedScore + agilityScore + benchScore + explosionScore), 45, 99);
}

function stableHash(value) {
  let hash = 2166136261;
  const str = String(value || "");
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const SCOUTING_INTERVIEW_THRESHOLD = 20;
const SCOUTING_MEDICAL_THRESHOLD = 35;

// Correlated-but-imperfect read on the hidden development trait: heavy investment
// buys real signal, not a spoiler. ~72% accurate to the true trait bucket.
function deriveMakeupRead(prospect, rng) {
  const trait = prospect.developmentKey || "NORMAL";
  const positive = ["High-motor competitor. Coaches around the league love the tape and the tone.",
    "Football-obsessed in the interview room — first in, last out at every school he's attended."];
  const neutral = ["Solid, professional makeup. No red flags, no standout intangibles either.",
    "Even-keeled evaluator's dream in interviews — says the right things, tape backs it up."];
  const concern = ["Interview raised questions about coachability. Splits the room.",
    "Talented, but multiple sources flagged effort inconsistency on tape between series."];
  const accurate = rng.next() < 0.72;
  const bucket = accurate
    ? (trait === "SUPERSTAR" || trait === "HIDDEN" ? "positive" : trait === "BUST" ? "concern" : "neutral")
    : rng.pick(["positive", "neutral", "concern"]);
  const bank = bucket === "positive" ? positive : bucket === "concern" ? concern : neutral;
  return { bucket, note: rng.pick(bank) };
}

// Deterministic per-prospect durability read — a fixed trait revealed by deep
// medical investment, not fresh randomness on every allocation call.
// Frame Matters (S133): the read now comes from the same body model that
// rolls real injuries, so a red flag predicts something. The id hash keeps
// some of each file private to the doctors (history the body does not show).
function deriveMedicalRead(prospect, frameNorms = null) {
  const seed = stableHash(prospect.id) % 100;
  const bodyRisk = frameNorms ? (frameInjuryFactor(prospect, frameNorms) - 1) * 220 : Math.max(0, (prospect.weightLbs || 220) - 260) * 0.15;
  const risk = seed * 0.7 + 12 + bodyRisk;
  if (risk < 55) return { level: "clean", note: "Medical staff signed off clean. No durability concerns on file." };
  if (risk < 80) return { level: "monitor", note: "Minor durability flag — team doctors want a re-check closer to the draft, not disqualifying." };
  return { level: "red-flag", note: "Significant medical risk flagged. Expect this to affect draft-day price more than the tape does." };
}

function developmentFocusRatings(team, player) {
  const offenseStyle = team?.schemeIdentity?.offense || schemeIdentityLabel(team).offense;
  const defenseStyle = team?.schemeIdentity?.defense || schemeIdentityLabel(team).defense;
  if (player.position === "QB") {
    return offenseStyle === "ground-control"
      ? ["awareness", "throwOnRun", "playRecognition", "discipline"]
      : ["throwAccuracyShort", "throwAccuracyMedium", "throwAccuracyDeep", "throwPower", "awareness"];
  }
  if (player.position === "RB") {
    return offenseStyle === "ground-control"
      ? ["breakTackle", "trucking", "carrying", "awareness"]
      : ["acceleration", "agility", "catching", "elusiveness"];
  }
  if (player.position === "WR" || player.position === "TE") {
    return offenseStyle === "air-raid"
      ? ["routeRunning", "release", "catching", "spectacularCatch"]
      : ["catching", "speed", "awareness", "discipline"];
  }
  if (player.position === "OL") {
    return offenseStyle === "ground-control"
      ? ["runBlocking", "strength", "awareness", "discipline"]
      : ["passBlocking", "awareness", "strength", "playRecognition"];
  }
  if (player.position === "DL" || player.position === "LB" || player.position === "DB") {
    return defenseStyle === "pressure-front"
      ? ["passRush", "blockShedding", "pursuit", "playRecognition"]
      : ["coverageShort", "coverageMedium", "coverageDeep", "playRecognition"];
  }
  return ["awareness", "discipline", "playRecognition", "agility"];
}

function playerDevelopmentContext(team, roster, player, centres = null) {
  if (!team) {
    return {
      developmentBonus: 0,
      developmentEnvironmentTilt: 0,
      focusRatings: [],
      moraleDelta: 0,
      recoveryBonus: 0
    };
  }
  const modifiers = teamWorldStateModifiers(team, roster);
  const resolvedCentres = centres || {
    ...DEVELOPMENT_ENVIRONMENT_PROFILE.fallbackCentres,
    tiltOffset: 0
  };
  // S90 — the environment is a differentiator measured against the league's own
  // centres, not a bonus measured against literals the league left behind. See
  // src/domain/developmentEnvironment.js for what those literals cost.
  const environmentTilt = developmentEnvironmentTilt(
    {
      training: Number(team?.owner?.facilities?.training ?? DEVELOPMENT_ENVIRONMENT_PROFILE.fallbackCentres.training),
      coachingDevelopment: Number(
        team?.coaching?.development ?? DEVELOPMENT_ENVIRONMENT_PROFILE.fallbackCentres.coachingDevelopment
      ),
      schemeFit: computeSchemeFit(player, team),
      cultureIdentity: modifiers.culture.identity,
      playerAge: Number(player.age)
    },
    resolvedCentres
  );
  const moraleDelta = modifiers.culture.identity === "confident" ? 1 : modifiers.culture.identity === "urgent" ? -1 : 0;
  const recoveryBonus = Number(
    clamp((Number(team?.owner?.facilities?.rehab || 72) - 72) / 700 + modifiers.extraRecoveryWeeks * 0.01, 0, 0.08).toFixed(3)
  );
  return {
    // The rounded, player-facing presentation of the same tilt. The engine
    // progresses on the continuous value so the rounding stays unbiased.
    developmentBonus: Math.round(environmentTilt),
    developmentEnvironmentTilt: environmentTilt,
    focusRatings: developmentFocusRatings(team, player),
    moraleDelta,
    recoveryBonus
  };
}

function teamTransactionAiProfile(team, roster = []) {
  const modifiers = teamWorldStateModifiers(team, roster);
  const strategy = team?.strategyProfile || "balanced";
  const personality = team?.owner?.personality || "legacy-builder";
  const patience = Number(team?.owner?.patience || 0.55);
  const market = Number(team?.owner?.marketSize || 1);
  const staffBudget = Number(team?.owner?.staffBudget || 25_000_000);
  return {
    picksBias:
      strategy === "rebuild" ? 1.18 : strategy === "retool" ? 1.08 : strategy === "contender" || strategy === "win-now" ? 0.88 : 1,
    veteranBias:
      strategy === "contender" || strategy === "win-now" ? 1.1 : strategy === "rebuild" ? 0.88 : 1,
    youthBias:
      strategy === "rebuild" ? 1.16 : strategy === "retool" ? 1.08 : strategy === "win-now" ? 0.9 : 1,
    schemeBias: Number((1 + Math.max(-0.08, Math.min(0.12, (modifiers.culture.identity === "developmental" ? 0.04 : 0) + (patience - 0.55) * 0.18))).toFixed(3)),
    tradeToleranceDelta:
      (personality === "win-now" ? -0.03 : personality === "profit-first" ? -0.015 : personality === "player-friendly" ? 0.01 : 0) +
      (modifiers.culture.identity === "urgent" ? -0.03 : modifiers.culture.identity === "developmental" ? 0.03 : 0),
    freeAgencyPull:
      (personality === "player-friendly" ? 4 : personality === "win-now" ? 3 : personality === "legacy-builder" ? 2 : 1) +
      (modifiers.culture.identity === "confident" ? 2 : 0) +
      (market >= 1.08 ? 1 : 0) +
      (staffBudget >= 35_000_000 ? 1 : 0),
    extensionFriendliness:
      (personality === "player-friendly" ? 0.05 : personality === "profit-first" ? -0.03 : 0) +
      (patience - 0.55) * 0.08
  };
}

function playerTradeValueForTeam(player, team, roster = [], { incoming = true } = {}) {
  if (!player) return 0;
  const profile = teamTransactionAiProfile(team, roster);
  const fit = computeSchemeFit(player, team);
  const age = Number(player.age || 26);
  const devTrait = player.developmentTrait;
  const devBoost = devTrait === "Superstar" ? 1.12 : devTrait === "Hidden Development" ? 1.06 : devTrait === "Bust" ? 0.92 : 1;
  const youthWeight = age <= 24 ? profile.youthBias : age >= 29 ? profile.veteranBias : 1;
  const fitWeight = 0.88 + Math.max(-0.08, Math.min(0.16, (fit - 70) / 100)) * profile.schemeBias;
  const moraleWeight = 0.95 + Math.max(-0.05, Math.min(0.06, ((player.morale || 72) - 72) / 100));
  const ageWeight = age <= 24 ? 1.08 : age <= 28 ? 1.02 : age <= 31 ? 0.97 : 0.88;
  const directionWeight = incoming ? 1 : 1 / Math.max(0.85, profile.schemeBias);
  return Math.round((player.overall || 70) * 3 * devBoost * youthWeight * fitWeight * moraleWeight * ageWeight * directionWeight);
}

function pickTradeValueForTeam(pick, team, roster = []) {
  if (!pick) return 0;
  const profile = teamTransactionAiProfile(team, roster);
  const top10Boost = (pick.originalPickIndex || 99) <= 10 ? 1.14 : 1;
  return Math.round(pickAssetValue(pick) * profile.picksBias * top10Boost);
}

function freeAgencyOfferScore(player, offer, team, roster = []) {
  const profile = teamTransactionAiProfile(team, roster);
  const fit = computeSchemeFit(player, team);
  const years = Number(offer?.years || 1);
  const salary = Number(offer?.salary || 0);
  const age = Number(player.age || 26);
  const contenderPull =
    (team?.strategyProfile === "contender" || team?.strategyProfile === "win-now" ? 10 : team?.strategyProfile === "rebuild" ? -6 : 0) +
    ((team?.season?.wins || 0) - (team?.season?.losses || 0)) * 0.8;
  const developmentPull = age <= 25 ? (team?.cultureProfile?.identity === "developmental" ? 9 : 0) + (profile.freeAgencyPull || 0) : 0;
  const veteranPull = age >= 29 ? (team?.strategyProfile === "contender" || team?.strategyProfile === "win-now" ? 8 : -2) : 0;
  return (
    salary / 350_000 +
    years * 2.5 +
    fit * 0.22 +
    profile.freeAgencyPull +
    contenderPull +
    developmentPull +
    veteranPull +
    Number(offer?.legacyMarketBonus || 0)
  );
}

/**
 * S108 — the prospect as the scouting department sees him.
 *
 * `overall` and `potential` are removed from the projection; the scouting
 * block carries `scoutedOverall` (the baseline read the class was generated
 * with, refined by evaluations elsewhere) and a `scoutedPotential` fogged by
 * the same ±6 band from a generator keyed on the draft year and prospect id.
 */
export const SCOUTED_POTENTIAL_FOG = Object.freeze({ min: -8, max: 8, floor: 50, ceiling: 99, bands: Object.freeze([4, 6, 8]) });

/**
 * S137 — how far apart the scouts are on a prospect. Not every read is equally
 * sure: the room agrees on some prospects (the estimate is within 4) and is far
 * apart on others (within 8). The band is drawn from the draft year and the
 * prospect id only, never from his real potential, so knowing the band says
 * nothing about which way the estimate is wrong. The average band is still 6.
 */
const SCOUT_SPLIT_LABELS = Object.freeze({ 4: "Scouts agree", 6: "Scouts split", 8: "Scouts far apart" });
export function scoutSplit(prospect, draftYear) {
  const bands = SCOUTED_POTENTIAL_FOG.bands;
  const band = bands[derivedRng(`draft-scout-split:${draftYear}:${prospect?.id}`).int(0, bands.length - 1)];
  return { band, label: SCOUT_SPLIT_LABELS[band] };
}

export function scoutedPotential(prospect, draftYear) {
  const truth = Number(prospect?.potential);
  if (!Number.isFinite(truth)) return null;
  const { band } = scoutSplit(prospect, draftYear);
  const fog = derivedRng(`draft-potential:${draftYear}:${prospect.id}`).int(-band, band);
  return clamp(Math.round(truth + fog), SCOUTED_POTENTIAL_FOG.floor, SCOUTED_POTENTIAL_FOG.ceiling);
}

/**
 * S113 — potential is a scouting read for every player you do not employ.
 * Current overall stays visible (a veteran's play is on film); what he can
 * still become is an estimate until he is yours. The band narrows with age and
 * the read is re-drawn each league year from a derived stream, so it never
 * touches the simulation's RNG and the same league always shows the same read.
 */
export const SCOUTED_PLAYER_POTENTIAL_FOG = Object.freeze([
  Object.freeze({ maxAge: 23, band: 6 }),
  Object.freeze({ maxAge: 26, band: 4 }),
  Object.freeze({ maxAge: 29, band: 2 })
]);

export function scoutedPlayerPotential(player, year) {
  const truth = Number(player?.potential);
  if (!Number.isFinite(truth)) return null;
  const age = Number(player?.age);
  const tier = SCOUTED_PLAYER_POTENTIAL_FOG.find((entry) => Number.isFinite(age) && age <= entry.maxAge);
  if (!tier) return truth;
  const fog = derivedRng(`player-potential:${year}:${player.id}`).int(-tier.band, tier.band);
  return clamp(Math.round(truth + fog), SCOUTED_POTENTIAL_FOG.floor, SCOUTED_POTENTIAL_FOG.ceiling);
}
export function scoutedProspectView(prospect, draftYear) {
  // `ratings` go too: overall is a pure position-weighted function of them,
  // so shipping the ratings ships the answer.
  const { overall, potential, ratings, ...rest } = prospect || {};
  return {
    ...rest,
    scouting: {
      ...(prospect?.scouting || {}),
      scoutedPotential: scoutedPotential(prospect, draftYear),
      scoutSplit: scoutSplit(prospect, draftYear)
    }
  };
}

/**
 * The same projection for a draft mutation's result, which spreads the live
 * `pendingDraft` (prepare, user pick, CPU run) into the API response.
 */
export function scoutedDraftResult(result) {
  if (!result || typeof result !== "object") return result;
  if (Array.isArray(result.available)) {
    return { ...result, available: result.available.map((prospect) => scoutedProspectView(prospect, result.year)) };
  }
  if (result.draft && Array.isArray(result.draft.available)) {
    return { ...result, draft: scoutedDraftResult(result.draft) };
  }
  return result;
}

function buildPlayerDevelopmentOutlook(player, team, roster = [], centres = null) {
  // The outlook must be built from the same centres the offseason will actually
  // progress him on. Leaving this on the declared fallbacks would put a number in
  // front of the player that the engine does not use — the surface reporting one
  // thing while the simulation does another.
  const context = playerDevelopmentContext(team, roster, player, centres);
  const fit = team ? computeSchemeFit(player, team) : player.schemeFit || 72;
  // S108 — the outlook must read the two inputs the engine develops on: the
  // player's own headroom and his trait. Before this it read facilities, fit
  // and age only, so a Bust at his ceiling in a top facility rendered
  // "surging" two lines beneath the POT badge that said he had nowhere to go.
  // Headroom is the term that binds: with none, the environment can lift
  // nothing, and the score cannot reach "surging" whatever the facility says.
  const headroom = Number.isFinite(Number(player.potential)) ? Number(player.potential) - Number(player.overall || 0) : 0;
  const headroomTerm = headroom <= 0 ? -2 : headroom >= 8 ? 1 : 0;
  const traitTerm = player.developmentTrait === "Superstar" ? 1 : player.developmentTrait === "Bust" ? -1 : 0;
  const trajectoryScore =
    context.developmentBonus +
    (fit >= 82 ? 1 : fit <= 64 ? -1 : 0) +
    (player.age <= 24 ? 1 : player.age >= 30 ? -1 : 0) +
    headroomTerm +
    traitTerm;
  const scored = trajectoryScore >= 3 ? "surging" : trajectoryScore >= 1 ? "positive" : trajectoryScore <= -2 ? "fragile" : "steady";
  // With no headroom there is nothing for the environment to lift: the best
  // an at-ceiling player can read is "steady". A great facility keeps him
  // there; it does not make him "positive".
  const trajectory = headroom <= 0 && (scored === "surging" || scored === "positive") ? "steady" : scored;
  return {
    trajectory,
    headroom,
    fit,
    fitLabel: fit >= 84 ? "ideal" : fit >= 74 ? "strong" : fit <= 64 ? "poor" : "average",
    developmentBonus: context.developmentBonus,
    focusRatings: context.focusRatings,
    culture: team?.cultureProfile?.identity || null,
    scheme: team?.schemeIdentity ? `${team.schemeIdentity.offense} / ${team.schemeIdentity.defense}` : null,
    weeklyPlan: team?.weeklyPlan?.summary || null,
    ownerPressure: team?.cultureProfile?.pressure ?? null,
    recoveryBonus: context.recoveryBonus,
    legacyScore: hallOfFameLegacyScore(player)
  };
}

function buildOwnerExpectation(team, roster = [], transactions = [], { currentWeek = 1 } = {}) {
  const owner = team?.owner || {};
  const culture = team?.cultureProfile || cultureIdentity(team, roster);
  const strategy = team?.strategyProfile || "balanced";
  const wins = Number(team?.season?.wins || 0);
  const losses = Number(team?.season?.losses || 0);
  const ties = Number(team?.season?.ties || 0);
  const gamesPlayed = wins + losses + ties;
  const winPct = gamesPlayed ? (wins + ties * 0.5) / gamesPlayed : 0.5;
  const projectedWins = Number((winPct * FOOTBALL_RULES.structure.regularSeasonWeeks).toFixed(1));
  const targetWinsBase =
    6 +
    ((team?.overallRating || 70) - 70) * 0.22 +
    (strategy === "win-now" ? 2.4 : strategy === "contender" ? 1.4 : strategy === "rebuild" ? -1.5 : strategy === "retool" ? -0.4 : 0) +
    ((owner?.priorities?.championships || 70) - 70) / 18 +
    (owner?.personality === "win-now" ? 1.2 : owner?.personality === "profit-first" ? -0.5 : 0);
  const targetWins = clamp(Math.round(targetWinsBase), 4, 14);
  const paceGap = Number((projectedWins - targetWins).toFixed(1));
  const recentMoves = transactions
    .filter((entry) => entry.teamId === team?.id || entry.teamA === team?.id || entry.teamB === team?.id)
    .slice(-12);
  const splashMoves = recentMoves.filter((entry) => ["trade", "signing", "fa-signing"].includes(entry.type)).length;
  const turnoverMoves = recentMoves.filter((entry) => ["release", "restructure"].includes(entry.type)).length;
  const liquidityPressure = operatingLiquidityPressure(owner);
  const cashPressure = liquidityPressure.pressure;
  const fanPressure = Math.max(0, 72 - Number(owner.fanInterest || 70)) * 0.8;
  const pacePressure = Math.max(0, targetWins - projectedWins) * 7.5;
  const transactionPressure = splashMoves >= 2 && paceGap < 0 ? 8 : turnoverMoves >= 3 ? 5 : 0;
  const culturePressure = culture.identity === "urgent" ? 8 : culture.identity === "confident" ? -5 : culture.identity === "developmental" ? -3 : 0;
  const patienceBuffer = Number(owner.patience || 0.55) * 24;
  const heat = clamp(Math.round(28 + cashPressure + fanPressure + pacePressure + transactionPressure + culturePressure - patienceBuffer), 5, 99);

  const mandate =
    owner.personality === "win-now" || (owner.priorities?.championships || 0) >= 85
      ? "playoffs-or-bust"
      : strategy === "rebuild" || culture.identity === "developmental"
        ? "develop-core"
        : owner.personality === "profit-first"
          ? "profit-and-stability"
          : "winning-season";

  const reasons = [];
  if (paceGap <= -2) reasons.push(`pace is ${Math.abs(paceGap).toFixed(1)} wins below target`);
  if ((owner.fanInterest || 70) < 58) reasons.push("fan interest is slipping");
  if (cashPressure >= 10) reasons.push("football-operations liquidity is critically thin");
  else if (cashPressure > 0) reasons.push("football-operations liquidity is under one year of modeled obligations");
  if (splashMoves >= 2 && paceGap < 0) reasons.push("aggressive moves have not paid off yet");
  if (!reasons.length && paceGap >= 1) reasons.push("club is ahead of owner mandate");
  if (!reasons.length) reasons.push("season is tracking near expectation");

  // Build ultimatum when owner patience is critically low mid-season
  let ultimatum = null;
  if (heat >= 75 && gamesPlayed >= 6 && (owner.patience || 0.55) <= 0.35) {
    const winsNeeded = Math.max(1, targetWins - wins);
    const weeksLeft = Math.max(0, FOOTBALL_RULES.structure.regularSeasonWeeks - gamesPlayed);
    ultimatum = {
      active: true,
      message: `Win ${winsNeeded} more game${winsNeeded !== 1 ? "s" : ""} or expect major changes.`,
      targetWins,
      winsNeeded,
      weeksLeft,
      consequence: mandate === "playoffs-or-bust" ? "coaching staff overhaul" : "full rebuild"
    };
  }

  return {
    mandate,
    targetWins,
    projectedWins,
    paceGap,
    heat,
    trend: heat >= 75 ? "critical" : heat >= 58 ? "warming" : heat <= 28 ? "stable" : "watch",
    splashMoves,
    operatingLiquidity: liquidityPressure.liquidity,
    reasons: reasons.slice(0, 3),
    evaluatedWeek: currentWeek,
    ultimatum
  };
}

function buildWeeklyMatchPlan(team, roster = [], opponent = null, opponentRoster = []) {
  const culture = team?.cultureProfile || cultureIdentity(team, roster);
  if (!team || !opponent) {
    return {
      opponentTeamId: null,
      focus: "self-scout",
      defenseFocus: "stay-multiple",
      summary: "Self-scout week",
      exploit: "No opponent loaded yet.",
      warning: "",
      passLeanDelta: 0,
      aggressionDelta: 0,
      tempoDelta: 0,
      offenseBoost: 0.6,
      defenseBoost: 0.6,
      disciplineBoost: culture.identity === "disciplined" ? 1.2 : 0
    };
  }

  const ownPassGame =
    averageTopPlayers(roster, "QB", 1, (player) => averagePlayerRating(player, ["throwAccuracyShort", "throwAccuracyMedium", "throwAccuracyDeep", "throwPower"], player.overall || 70)) *
      0.46 +
    averageTopPlayers(roster, "WR", 3, (player) => averagePlayerRating(player, ["catching", "routeRunning", "speed"], player.overall || 70)) *
      0.32 +
    averageTopPlayers(roster, "OL", 5, (player) => averagePlayerRating(player, ["passBlocking", "awareness"], player.overall || 70)) *
      0.22;
  const ownRunGame =
    averageTopPlayers(roster, "RB", 2, (player) => averagePlayerRating(player, ["acceleration", "elusiveness", "breakTackle"], player.overall || 70)) *
      0.48 +
    averageTopPlayers(roster, "OL", 5, (player) => averagePlayerRating(player, ["runBlocking", "strength"], player.overall || 70)) * 0.34 +
    averageTopPlayers(roster, "TE", 2, (player) => averagePlayerRating(player, ["runBlocking", "catching"], player.overall || 70)) * 0.18;
  const ownPassProtection = averageTopPlayers(
    roster,
    "OL",
    5,
    (player) => averagePlayerRating(player, ["passBlocking", "awareness", "strength"], player.overall || 70)
  );
  const ownCoverage = averageTopPlayers(
    roster,
    "DB",
    4,
    (player) =>
      averagePlayerRating(
        player,
        ["coverageShort", "coverageMedium", "coverageDeep", "manCoverage", "zoneCoverage", "playRecognition"],
        player.overall || 70
      )
  );
  const ownFront = Math.round(
    averageTopPlayers(roster, "DL", 4, (player) => averagePlayerRating(player, ["passRush", "blockShedding", "tackle"], player.overall || 70)) *
      0.55 +
      averageTopPlayers(roster, "LB", 3, (player) => averagePlayerRating(player, ["pursuit", "tackle", "coverage"], player.overall || 70)) *
        0.45
  );

  const oppCoverage = averageTopPlayers(
    opponentRoster,
    "DB",
    4,
    (player) =>
      averagePlayerRating(
        player,
        ["coverageShort", "coverageMedium", "coverageDeep", "manCoverage", "zoneCoverage", "playRecognition"],
        player.overall || 70
      )
  );
  const oppPassRush = Math.round(
    averageTopPlayers(opponentRoster, "DL", 4, (player) => averagePlayerRating(player, ["passRush", "blockShedding"], player.overall || 70)) *
      0.62 +
      averageTopPlayers(opponentRoster, "LB", 3, (player) => averagePlayerRating(player, ["passRush", "pursuit"], player.overall || 70)) *
        0.38
  );
  const oppRunFront = Math.round(
    averageTopPlayers(opponentRoster, "DL", 4, (player) => averagePlayerRating(player, ["tackle", "blockShedding", "strength"], player.overall || 70)) *
      0.58 +
      averageTopPlayers(opponentRoster, "LB", 3, (player) => averagePlayerRating(player, ["tackle", "pursuit"], player.overall || 70)) *
        0.42
  );
  const oppPassGame =
    averageTopPlayers(
      opponentRoster,
      "QB",
      1,
      (player) => averagePlayerRating(player, ["throwAccuracyShort", "throwAccuracyMedium", "throwAccuracyDeep", "throwPower"], player.overall || 70)
    ) *
      0.46 +
    averageTopPlayers(
      opponentRoster,
      "WR",
      3,
      (player) => averagePlayerRating(player, ["catching", "routeRunning", "speed"], player.overall || 70)
    ) *
      0.34 +
    averageTopPlayers(
      opponentRoster,
      "OL",
      5,
      (player) => averagePlayerRating(player, ["passBlocking", "awareness"], player.overall || 70)
    ) *
      0.2;
  const oppRunGame =
    averageTopPlayers(
      opponentRoster,
      "RB",
      2,
      (player) => averagePlayerRating(player, ["acceleration", "elusiveness", "breakTackle"], player.overall || 70)
    ) *
      0.52 +
    averageTopPlayers(
      opponentRoster,
      "OL",
      5,
      (player) => averagePlayerRating(player, ["runBlocking", "strength"], player.overall || 70)
    ) *
      0.48;
  const oppPassProtection = averageTopPlayers(
    opponentRoster,
    "OL",
    5,
    (player) => averagePlayerRating(player, ["passBlocking", "awareness", "strength"], player.overall || 70)
  );

  let focus = "balanced-script";
  let defenseFocus = "stay-multiple";
  let exploit = "Lean on base efficiency.";
  let warning = "";
  let passLeanDelta = 0;
  let aggressionDelta = 0;
  let tempoDelta = 0;
  let offenseBoost = 0.6;
  let defenseBoost = 0.7;
  let disciplineBoost = culture.identity === "disciplined" ? 1.2 : 0;

  if (ownPassGame - oppCoverage >= 4) {
    focus = "attack-secondary";
    passLeanDelta += 0.05;
    offenseBoost += 1.7;
    exploit = "Their secondary is the cleanest weekly target.";
  } else if (ownRunGame - oppRunFront >= 4) {
    focus = "lean-run";
    passLeanDelta -= 0.06;
    offenseBoost += 1.5;
    exploit = "The run front is soft enough to stay on schedule.";
  } else if (oppPassRush - ownPassProtection >= 4) {
    focus = "protect-front";
    passLeanDelta -= 0.03;
    offenseBoost += 0.9;
    disciplineBoost += 1.1;
    warning = "Their pass rush can wreck long-dropback offense.";
  } else if ((team.strategyProfile || "balanced") === "win-now" || culture.identity === "urgent") {
    focus = "tempo-script";
    tempoDelta += 0.05;
    passLeanDelta += 0.02;
    offenseBoost += 1.1;
    exploit = "Push pace before the opponent settles in.";
  }

  if (ownFront - oppPassProtection >= 4) {
    defenseFocus = "pressure-pocket";
    aggressionDelta += 0.08;
    defenseBoost += 1.6;
    if (!warning) warning = "Pressure should force them off-script.";
  } else if (ownCoverage - oppPassGame >= 4) {
    defenseFocus = "flood-coverage";
    aggressionDelta -= 0.02;
    defenseBoost += 1.3;
  } else if (oppRunGame - ownFront >= 3) {
    defenseFocus = "load-box";
    aggressionDelta += 0.03;
    defenseBoost += 1.0;
    warning = warning || "The ground game needs extra bodies this week.";
  }

  if (culture.identity === "confident") {
    offenseBoost += 0.4;
    defenseBoost += 0.4;
  }
  if (culture.identity === "urgent") {
    tempoDelta += 0.03;
    aggressionDelta += 0.02;
  }
  if (team.owner?.hotSeat) {
    offenseBoost += 0.3;
    defenseBoost += 0.3;
  }

  return {
    opponentTeamId: opponent.id,
    focus,
    defenseFocus,
    summary: `${focus.replace(/-/g, " ")}; ${defenseFocus.replace(/-/g, " ")}`,
    exploit,
    warning,
    passLeanDelta: Number(passLeanDelta.toFixed(2)),
    aggressionDelta: Number(aggressionDelta.toFixed(2)),
    tempoDelta: Number(tempoDelta.toFixed(2)),
    offenseBoost: Number(offenseBoost.toFixed(2)),
    defenseBoost: Number(defenseBoost.toFixed(2)),
    disciplineBoost: Number(disciplineBoost.toFixed(2))
  };
}

/**
 * S102 — coaches get names.
 *
 * `make()` fell back to the role label, so every head coach in every league was
 * called "Head Coach" and every coordinator "Offensive Coordinator". Beyond the
 * immersion cost, `nodeForStaff` identifies a coach by (teamId, role, name), so
 * the identity it was built on carried no information at all: the name column
 * was a constant per role, league-wide, for the life of the franchise.
 *
 * Names are drawn from a `derivedRng` keyed on (staff identity, role) whenever
 * a `nameSeedKey` is supplied, never from the passed `rng`. That is deliberate:
 * this builder runs on normalizer paths where drawing from the session stream
 * would desync a replayed save (the constraint S63 established), and it also
 * means adding names does not shift the stream for any caller that already
 * exists. Deterministic, distinct, and free of side effects on calibration.
 */
function buildStaffProfile(rng, existing = null, { nameSeedKey = null } = {}) {
  const archetypes = Object.keys(COACHING_TENDENCY_ARCHETYPES);
  const pickArchetype = () => {
    if (typeof rng?.pick === "function") return rng.pick(archetypes);
    return archetypes[0] || "balanced";
  };
  const tendencyKey =
    existing?.tendencyKey && COACHING_TENDENCY_ARCHETYPES[existing.tendencyKey]
      ? existing.tendencyKey
      : pickArchetype();
  const nameFor = (role, fallback) => {
    const existingName = existing?.[role]?.name;
    // The role label is what the old fallback wrote, so treat a stored copy of
    // it as the absence of a name rather than as a name worth preserving —
    // otherwise every save in existence keeps "Head Coach" forever.
    if (existingName && existingName !== fallback) return existingName;
    const source = nameSeedKey ? derivedStaffRng(`${nameSeedKey}|name|${role}`) : rng;
    if (typeof source?.pick !== "function") return fallback;
    return generatePersonName(source) || fallback;
  };
  const make = (role, fallback, specialty = {}) => ({
    name: nameFor(role, fallback),
    playcalling: Number.isFinite(existing?.[role]?.playcalling) ? existing[role].playcalling : rng.int(62, 93),
    development: Number.isFinite(existing?.[role]?.development) ? existing[role].development : rng.int(62, 93),
    discipline: Number.isFinite(existing?.[role]?.discipline) ? existing[role].discipline : rng.int(62, 93),
    yearsRemaining: Number.isFinite(existing?.[role]?.yearsRemaining) ? existing[role].yearsRemaining : rng.int(2, 5),
    specialty
  });
  return {
    tendencyKey,
    headCoach: make("headCoach", "Head Coach", { area: "leadership" }),
    offensiveCoordinator: make("offensiveCoordinator", "Offensive Coordinator", { area: "offense" }),
    defensiveCoordinator: make("defensiveCoordinator", "Defensive Coordinator", { area: "defense" }),
    scoutingDirector: make("scoutingDirector", "Scouting Director", { area: "scouting" }),
    capAnalyst: make("capAnalyst", "Cap Analyst", { area: "finance" }),
    strengthCoach: make("strengthCoach", "Strength Coach", { area: "conditioning" }),
    medicalDirector: make("medicalDirector", "Medical Director", { area: "health" })
  };
}

function applyStaffToCoaching(team) {
  if (!team?.staff) return;
  const hc = team.staff.headCoach;
  const oc = team.staff.offensiveCoordinator;
  const dc = team.staff.defensiveCoordinator;
  const scouting = team.staff.scoutingDirector || { development: 72 };
  const strength = team.staff.strengthCoach || { development: 72, discipline: 72 };
  const medical = team.staff.medicalDirector || { discipline: 72 };
  const capAnalyst = team.staff.capAnalyst || { discipline: 72 };
  const tendencies =
    COACHING_TENDENCY_ARCHETYPES[team.staff.tendencyKey] || COACHING_TENDENCY_ARCHETYPES.balanced;
  team.coaching = {
    offense: clamp(Math.round((oc.playcalling * 0.58 + hc.playcalling * 0.42)), 40, 99),
    defense: clamp(Math.round((dc.playcalling * 0.58 + hc.playcalling * 0.42)), 40, 99),
    discipline: clamp(
      Math.round(hc.discipline * 0.5 + (oc.discipline + dc.discipline) * 0.12 + strength.discipline * 0.14 + capAnalyst.discipline * 0.12),
      40,
      99
    ),
    development: clamp(Math.round((hc.development + oc.development + dc.development + scouting.development + strength.development) / 5), 40, 99),
    wellness: clamp(Math.round((medical.discipline * 0.55 + strength.development * 0.45)), 40, 99),
    tendencies
  };
}

function computeTeamStrategyProfile(team, roster = []) {
  const avgAge = roster.length ? roster.reduce((sum, player) => sum + (player.age || 26), 0) / roster.length : 26;
  if ((team.overallRating || 70) >= 87 && avgAge >= 27.2) return "win-now";
  if ((team.overallRating || 70) >= 84 && avgAge >= 26.5) return "contender";
  if ((team.overallRating || 70) <= 72 || avgAge <= 24.5) return "rebuild";
  if ((team.overallRating || 70) <= 77 && avgAge <= 25.5) return "retool";
  return "balanced";
}

// S86 [audit #8] — this rebuild runs unconditionally on the restore path, so a
// fixed key literal silently strips any owner field added elsewhere. Measured:
// `confidenceLog` (written by ownerConfidence.js) was the ONLY dropped path in
// an entire snapshot round trip, across all 32 teams. Spreading `existing`
// first carries unknown keys through, so the next owner field added cannot
// vanish the same way — the whitelist keys below still win where they apply.
// `patience` is also no longer re-rounded when it already exists: the write
// site stores 4dp and the confidence bands are exact-boundary, so re-rounding
// on restore could move an owner from "steady" to "strained" with no in-game event.
// S86 [audit #6] — see toSnapshot. Drops only the duplicated archive entries;
// every other postseason field (bracket, superBowl, rounds) is preserved.
function leanPostseason(postseason) {
  if (!postseason || typeof postseason !== "object") return postseason;
  if (!Array.isArray(postseason.gameArchiveEntries)) return postseason;
  const { gameArchiveEntries, ...rest } = postseason;
  return rest;
}

function buildOwnerProfile(rng, existing = null) {
  const market = Number(existing?.marketSize ?? rng.float(0.85, 1.2));
  const hasPatience = Number.isFinite(Number(existing?.patience));
  const patience = Number(existing?.patience ?? rng.float(0.28, 0.76));
  return {
    ...(existing && typeof existing === "object" ? existing : {}),
    marketSize: Number(market.toFixed(2)),
    ticketPrice: Math.round(Number(existing?.ticketPrice ?? rng.int(75, 210))),
    fanInterest: clamp(Math.round(Number(existing?.fanInterest ?? rng.int(58, 84))), 20, 100),
    cash: Math.round(Number(existing?.cash ?? rng.int(70_000_000, 260_000_000))),
    staffBudget: Math.round(Number(existing?.staffBudget ?? rng.int(18_000_000, 42_000_000))),
    facilities: {
      training: clamp(Math.round(Number(existing?.facilities?.training ?? rng.int(60, 85))), 40, 99),
      rehab: clamp(Math.round(Number(existing?.facilities?.rehab ?? rng.int(60, 85))), 40, 99),
      analytics: clamp(Math.round(Number(existing?.facilities?.analytics ?? rng.int(55, 86))), 40, 99)
    },
    finances: {
      revenueYtd: Math.round(Number(existing?.finances?.revenueYtd ?? 0)),
      expensesYtd: Math.round(Number(existing?.finances?.expensesYtd ?? 0))
    },
    patience: hasPatience ? patience : Number(patience.toFixed(2)),
    personality: existing?.personality || (typeof rng?.pick === "function" ? rng.pick(["profit-first", "legacy-builder", "win-now", "player-friendly"]) : "legacy-builder"),
    hotSeat: existing?.hotSeat === true,
    expectation: existing?.expectation || null,
    priorities: existing?.priorities || {
      championships: rng.int(60, 95),
      profit: rng.int(45, 90),
      loyalty: rng.int(40, 88),
      patience: Math.round(patience * 100)
    }
  };
}

export function computeSchemeFit(player, team) {
  const passRate = team?.scheme?.passRate ?? 0.54;
  const aggression = team?.scheme?.aggression ?? 0.5;
  const ratings = player?.ratings || {};
  if (player.position === "QB") {
    return clamp(
      Math.round((ratings.throwAccuracyShort || ratings.throwAccuracy || 65) * 0.26 + (ratings.throwAccuracyMedium || ratings.throwAccuracy || 65) * 0.34 + (ratings.throwAccuracyDeep || ratings.throwAccuracy || 65) * 0.16 + (ratings.awareness || 65) * 0.14 + (ratings.throwPower || 65) * 0.1 + passRate * 22),
      45,
      99
    );
  }
  if (player.position === "RB") {
    return clamp(
      Math.round((ratings.acceleration || 65) * 0.34 + (ratings.agility || 65) * 0.33 + (1 - passRate) * 38),
      45,
      99
    );
  }
  if (["WR", "TE"].includes(player.position)) {
    return clamp(
      Math.round((ratings.catching || 65) * 0.55 + (ratings.speed || 65) * 0.25 + passRate * 28),
      45,
      99
    );
  }
  if (player.position === "OL") {
    return clamp(
      Math.round((ratings.passBlocking || 65) * (0.42 + passRate * 0.22) + (ratings.runBlocking || 65) * (0.42 + (1 - passRate) * 0.22)),
      45,
      99
    );
  }
  if (["DL", "LB", "DB"].includes(player.position)) {
    const coverageShort = coverageDepthRating(ratings, "short");
    const coverageMedium = coverageDepthRating(ratings, "medium");
    const coverageDeep = coverageDepthRating(ratings, "deep");
    return clamp(
      Math.round(
        coverageShort * 0.16 +
          coverageMedium * 0.18 +
          coverageDeep * 0.14 +
          (ratings.playRecognition || 65) * 0.22 +
          (ratings.awareness || 65) * 0.16 +
          (ratings.coverage || 65) * 0.06 +
          aggression * 10
      ),
      45,
      99
    );
  }
  return clamp(Math.round((ratings.awareness || 65) * 0.45 + (ratings.discipline || 65) * 0.35 + 20), 45, 99);
}

function computeTeamChemistry(roster = [], team = null) {
  if (!roster.length) return 68;
  const avgMorale = roster.reduce((sum, p) => sum + (p.morale || 70), 0) / roster.length;
  const avgFit = roster.reduce((sum, p) => sum + (p.schemeFit || computeSchemeFit(p, team)), 0) / roster.length;
  const ageVariance = roster.reduce((sum, p) => sum + Math.abs((p.age || 26) - 26), 0) / roster.length;
  return clamp(Math.round(avgMorale * 0.45 + avgFit * 0.45 - ageVariance * 0.7 + 8), 35, 99);
}

function primaryCategoryForPosition(position) {
  if (position === "QB") return "passing";
  if (position === "RB") return "rushing";
  if (position === "WR" || position === "TE") return "receiving";
  if (position === "OL") return "blocking";
  if (position === "K") return "kicking";
  if (position === "P") return "punting";
  return "defense";
}

function* awardRecipients(season) {
  for (const [award, value] of Object.entries(season)) {
    if (award === "year" || award === "stage" || !value || typeof value !== "object") continue;
    if (Array.isArray(value)) {
      for (const entry of value) {
        if (entry?.playerId != null) yield [entry.playerId, award];
      }
      continue;
    }
    if (value.playerId != null) yield [value.playerId, award];
    for (const [name, entry] of Object.entries(value)) {
      if (entry?.playerId != null && entry.playerId !== value.playerId) yield [entry.playerId, `${award}.${name}`];
    }
  }
}

function countPlayerChampionships(player, champions) {
  let count = 0;
  for (const [year, season] of Object.entries(player.seasonStats || {})) {
    const teamId = season.meta?.teamId || player.teamId;
    if (champions.some((entry) => entry.year === Number(year) && entry.championTeamId === teamId)) count += 1;
  }
  return count;
}

function hallOfFameLegacyScore(player) {
  const stats = player.careerStats || {};
  const pass = stats.passing || {};
  const rush = stats.rushing || {};
  const rec = stats.receiving || {};
  const def = stats.defense || {};
  const kick = stats.kicking || {};
  const punt = stats.punting || {};
  let score = 0;
  score += (player.overall || 70) * 1.6;
  score += (player.seasonsPlayed || 0) * 6;
  score += (stats.gamesStarted || 0) * 0.32;
  score += (pass.yards || 0) / 220;
  score += (pass.td || 0) * 1.8;
  score -= (pass.int || 0) * 0.45;
  score += (rush.yards || 0) / 90;
  score += (rush.td || 0) * 1.8;
  score += (rec.yards || 0) / 95;
  score += (rec.td || 0) * 1.9;
  score += (def.tackles || 0) * 0.08;
  score += (def.sacks || 0) * 2.6;
  score += (def.int || 0) * 2.4;
  score += (def.passDefended || 0) * 0.35;
  score += (kick.fgm || 0) * 0.7;
  score += (punt.in20 || 0) * 0.3;
  return Number(score.toFixed(2));
}

function defaultRulebookRows() {
  return [
    { section: "League Setup", topic: "Season Setup", summary: "Create or resume a league, pick a team, and load realism profiles if available." },
    { section: "Simulation", topic: "Weekly Advance", summary: "Advancing the calendar simulates games, injuries, news, standings, and stat progression." },
    { section: "Roster", topic: "Depth Charts", summary: "Depth order drives role share, snap counts, touches, and long-run stat accumulation." },
    { section: "Contracts", topic: "Cap Management", summary: "Extensions, restructures, tags, options, waivers, and dead cap all feed the cap sheet." },
    { section: "Scouting", topic: "Draft Cycle", summary: "Allocate scouting points, lock your board, and manage user or CPU draft picks." },
    { section: "Realism", topic: "Verification", summary: "Run 10-20 year checks to compare season and career output against PFR-based target profiles." },
    { section: "Commissioner", topic: "Admin Tools", summary: "Override retirements, force player edits, export or import snapshots, and inspect diagnostics." }
  ];
}

/**
 * A fresh offseason pipeline. The stage list and its order are the sport's
 * calendar (src/sport/football/calendar.js for football), declared once.
 */
function defaultOffseasonPipeline(year, calendar) {
  return {
    year,
    stage: firstOffseasonStageId(calendar),
    completed: false,
    stages: offseasonStageIds(calendar),
    history: []
  };
}

/**
 * Draft-board accessors (S67).
 *
 * `order` is one entry per selection, so the team on the clock is a direct
 * index. Every call site used to compute `(currentPick - 1) % 32` against a
 * 32-entry array, which is why the pick ledger could never influence anything
 * and why any consumer that looked past round one read the wrong team.
 */
function draftSlotForPick(draft, pick = draft?.currentPick) {
  if (!draft || !Array.isArray(draft.slots)) return null;
  return draft.slots[Number(pick) - 1] || null;
}

function draftTeamOnClock(draft, pick = draft?.currentPick) {
  if (!draft) return null;
  const index = Number(pick) - 1;
  if (!Number.isInteger(index) || index < 0) return null;
  return draft.order?.[index] || draftSlotForPick(draft, pick)?.teamId || null;
}

function draftRoundForPick(draft, pick = draft?.currentPick) {
  const slot = draftSlotForPick(draft, pick);
  if (slot?.round) return slot.round;
  // Legacy boards carry no slot metadata; fall back to the flat 32-per-round
  // assumption they were built on.
  return Math.floor((Number(pick) - 1) / 32) + 1;
}

/**
 * Compensatory-formula valuation of a departing or arriving free agent (S67).
 *
 * Derived from the two things that actually price a free agent — what the deal
 * pays and how good he is — and validated finite at the point of write, so a
 * missing field can never again silently poison the whole ledger.
 */
function compLossValue(player) {
  const contract = normalizeContract(player?.contract || {});
  const capHit = Number(contract.capHit || contract.salary || 0);
  const overall = Number(player?.overall || 0);
  const value = Math.round(capHit / 120_000 + Math.max(0, overall - 60) * 4);
  return Number.isFinite(value) ? Math.max(50, value) : 50;
}

function compGainValue({ salary = 0, overall = 0 } = {}) {
  const value = Math.round(Number(salary || 0) / 120_000 + Math.max(0, Number(overall || 0) - 60) * 4);
  return Number.isFinite(value) ? Math.max(50, value) : 50;
}

function pickAssetValue(pick) {
  const yearPenalty = Math.max(0, Number(pick.year || 0) - Number(pick.baseYear || pick.year || 0));
  return Math.max(20, Math.round(420 - pick.round * 48 - (pick.originalPickIndex || 16) * 2 - yearPenalty * 44));
}

function ensurePlayerRuntime(player, rng = null) {
  ensurePlayerVisualIdentity(player);
  if (!player.rosterSlot) player.rosterSlot = "active";
  if (!Number.isFinite(player.depthChartOrder)) player.depthChartOrder = 99;
  if (!Number.isFinite(player.jerseyNumber)) {
    player.jerseyNumber = jerseyNumberForPlayer(player.position, player.id || `${player.teamId}-${player.name}`);
  }
  if (!Number.isFinite(player.morale)) player.morale = rng ? rng.int(58, 86) : 72;
  if (!Number.isFinite(player.motivation)) player.motivation = rng ? rng.int(56, 88) : 72;
  if (!player.injury) player.injury = null;
  if (!Number.isFinite(player.reinjuryRisk)) player.reinjuryRisk = 0;
  if (!Number.isFinite(player.suspensionWeeks)) player.suspensionWeeks = 0;
  if (!Number.isFinite(player.schemeFit)) player.schemeFit = rng ? rng.int(58, 86) : 72;
  if (!Number.isFinite(player.chemistryImpact)) player.chemistryImpact = rng ? rng.int(-6, 8) : 1;
  if (!player.designations || typeof player.designations !== "object") {
    player.designations = {
      ir: false,
      pup: false,
      nfi: false,
      gameDayInactive: false
    };
  }
  player.designations.ir = player.designations.ir === true;
  player.designations.pup = player.designations.pup === true;
  player.designations.nfi = player.designations.nfi === true;
  player.designations.gameDayInactive = player.designations.gameDayInactive === true;
  if (player.injury && typeof player.injury === "object") {
    if (!player.injury.bodyPart) player.injury.bodyPart = player.injury.type || "unknown";
    if (!Number.isFinite(player.injury.reinjuryRisk)) player.injury.reinjuryRisk = 0;
  }
  if (!player.retirementOverride || typeof player.retirementOverride !== "object") {
    player.retirementOverride = null;
  } else {
    player.retirementOverride.active = player.retirementOverride.active === true;
    player.retirementOverride.minWinningPct = clamp(
      Number(player.retirementOverride.minWinningPct ?? 0.55),
      0.3,
      0.9
    );
    player.retirementOverride.teamId = player.retirementOverride.teamId || player.teamId;
  }
  player.contract = normalizeContract(player.contract);
}

function ensureLeagueRuntime(league) {
  if (!league.weeklyHistory) league.weeklyHistory = [];
  if (!league.architectTheses || typeof league.architectTheses !== "object") league.architectTheses = {};
  if (!Array.isArray(league.gameArchive)) league.gameArchive = [];
  if (!league.awards) league.awards = [];
  if (!league.capLedger) league.capLedger = {};
  if (!league.teamCapOverride) league.teamCapOverride = {};
  if (!league.depthCharts) league.depthCharts = {};
  if (!league.depthChartSnapShares) league.depthChartSnapShares = {};
  if (!league.waiverWire) league.waiverWire = [];
  if (!league.pendingWaiverClaims) league.pendingWaiverClaims = [];
  if (!league.pendingDraft) league.pendingDraft = null;
  for (const prospect of league.pendingDraft?.available || []) ensurePlayerVisualIdentity(prospect);
  if (!Array.isArray(league.draftHistory)) league.draftHistory = [];
  if (!Array.isArray(league.archivedDraftPicks)) league.archivedDraftPicks = [];
  if (!league.transactionLog) league.transactionLog = [];
  if (!Number.isFinite(league.transactionSeq)) league.transactionSeq = league.transactionLog.length;
  if (!league.scouting) league.scouting = { teams: {}, weeklyPoints: 12 };
  if (!Number.isFinite(league.scouting.weeklyPoints)) league.scouting.weeklyPoints = 12;
  if (!league.scouting.teams) league.scouting.teams = {};
  if (!Array.isArray(league.newsFeed)) league.newsFeed = [];
  if (!Array.isArray(league.eventLog)) league.eventLog = [];
  if (!Array.isArray(league.gmDecisionLedger)) league.gmDecisionLedger = [];
  if (!Array.isArray(league.gmStewardshipReports)) league.gmStewardshipReports = [];
  if (!Array.isArray(league.calibrationJobs)) league.calibrationJobs = [];
  if (!Array.isArray(league.draftPicks)) league.draftPicks = [];
  if (!Array.isArray(league.compensatoryPicks)) league.compensatoryPicks = [];
  if (!Array.isArray(league.freeAgencyMoves)) league.freeAgencyMoves = [];
  if (!Array.isArray(league.hallOfFame)) league.hallOfFame = [];
  if (!Array.isArray(league.rulebookNotes)) league.rulebookNotes = [];
  if (!league.compFormulaLedger || typeof league.compFormulaLedger !== "object") {
    league.compFormulaLedger = { losses: {}, gains: {} };
  }
  if (!league.offseasonPipeline || typeof league.offseasonPipeline !== "object") {
    league.offseasonPipeline = defaultOffseasonPipeline(
      league.year || new Date().getFullYear(),
      getSportRules(league.sportId).calendar
    );
  }
  if (!league.observability || typeof league.observability !== "object") {
    league.observability = { counters: {}, timings: {}, lastUpdated: Date.now() };
  }
  if (!league.freeAgencyMarket || typeof league.freeAgencyMarket !== "object") {
    league.freeAgencyMarket = { stage: "open-market", offers: [] };
  }
  if (!league.negotiations || typeof league.negotiations !== "object") league.negotiations = {};
  // S101 — declared by createLeagueBase but never backfilled here. `fromSnapshot`
  // spreads `league.retiredPlayers` unguarded, so a payload without it threw
  // `retiredPlayers is not iterable` AFTER the compatibility check said ok.
  if (!Array.isArray(league.retiredPlayers)) league.retiredPlayers = [];
  if (!Array.isArray(league.retiredNumbers)) league.retiredNumbers = [];
  if (!Array.isArray(league.champions)) league.champions = [];
  // S103 — assign the league its own identity before anything keys off it.
  // Derived from persisted content, never from the session RNG (this is a
  // normalizer; see the S63 note below), and written once so it persists in the
  // snapshot from here on. Everything downstream — staff generation, the
  // coaching market — used to fall back to the start year, which is the same
  // number for every league anyone starts in that year.
  ensureLeagueIdentity(league);
  if (!Array.isArray(league.history)) league.history = [];
  if (!league.settings || typeof league.settings !== "object") league.settings = { ...DEFAULT_LEAGUE_SETTINGS };
  league.settings = {
    ...DEFAULT_LEAGUE_SETTINGS,
    ...league.settings
  };
  if (league.capModel) {
    const projectedCap = salaryCapForSeason(league.capModel, financialYearForLeague(league), Number(league.settings.capGrowthRate));
    for (const team of league.teams) {
      if (!Object.hasOwn(league.teamCapOverride, team.id)) league.teamCapOverride[team.id] = projectedCap;
    }
  }
  for (const team of league.teams) {
    // S101 — the third declaration site of `team.season`, and the one that had
    // drifted. `createTeamSeasonState` (teamFactory.js) declares twelve keys;
    // creation and season-reset were unified in S71, but this restore normalizer
    // was still backfilling exactly two of them. A snapshot missing `season`
    // came back with `{drivesFor, drivesAgainst}` only, the validator called it
    // compatible, and the next `advanceWeek` wrote `wins: null` and then threw
    // on `season.weekResults.push` — a permanently unadvanceable franchise.
    // Merge over the canonical shape so this site cannot drift from it again.
    team.season = { ...createTeamSeasonState(league.year), ...(team.season && typeof team.season === "object" ? team.season : {}) };
    for (const [key, fallback] of Object.entries(createTeamSeasonState(league.year))) {
      const value = team.season[key];
      if (Array.isArray(fallback)) {
        if (!Array.isArray(value)) team.season[key] = [];
      } else if (!Number.isFinite(value)) {
        team.season[key] = fallback;
      }
    }
    if (!Array.isArray(team.retiredNumbers)) team.retiredNumbers = [];
    Object.assign(team, ensureTeamIdentity(team));
    if (!team.staff || STAFF_ROLE_KEYS.some((role) => !team.staff?.[role])) {
      // S63 — describes a fixed defect, not live debt. innovation-pack:ignore
      // Was `{ int: () => 76, pick: (items) => items[0] }`, which gave every
      // team in every browser-created league identical 76-rated staff, one shared
      // tendency archetype, and a corrupt `yearsRemaining: 76`. The stub existed
      // because a normalizer must not draw from the session RNG stream; the
      // derived source keeps that guarantee and still varies by team.
      team.staff = buildStaffProfile(derivedStaffRng(staffSeedKey(league, team.id)), team.staff, {
        nameSeedKey: staffSeedKey(league, team.id)
      });
    }
    if (!team.strategyProfile) team.strategyProfile = "balanced";
    // S63 — describes a fixed defect, not live debt. innovation-pack:ignore
    // The same flat stub, with a wider blast radius. Every owner in every
    // browser league shared one market size, ticket price, staff budget, cash
    // position, facility level and personality, so big-market vs small-market,
    // the revenue model, the owner-pressure loop and the staff budget were all
    // constants. Derived per team, still session-RNG-free.
    team.owner = buildOwnerProfile(derivedStaffRng(`owner|${staffSeedKey(league, team.id)}`), team.owner);
    if (!Number.isFinite(team.chemistry)) team.chemistry = 70;
    applyStaffToCoaching(team);
  }
}

function toTeamIdentity(team) {
  return {
    id: team.id,
    abbrev: team.abbrev || team.id,
    name: team.name,
    city: team.city || null,
    nickname: team.nickname || null,
    conference: team.conference,
    division: team.division
  };
}

function toDashboardTeam(team) {
  return {
    ...toTeamIdentity(team),
    overallRating: team.overallRating,
    // S63 split unit ratings. The pre-game tactical brief derives its soft-side
    // read from these; without them `buildMatchupEdgeRead` returns its honest
    // "unknown" state and the receipt silently never renders, so the opponent
    // read the drive engine acts on stays invisible to the player.
    runDefenseRating: team.runDefenseRating ?? null,
    passDefenseRating: team.passDefenseRating ?? null,
    coaching: team.coaching,
    scheme: team.scheme,
    schemeIdentity: team.schemeIdentity || null,
    strategyProfile: team.strategyProfile || "balanced",
    staff: team.staff || null,
    weeklyPlan: team.weeklyPlan || null,
    chemistry: team.chemistry || 70,
    cultureProfile: team.cultureProfile || null,
    owner: team.owner || null
  };
}

function ensureDepthCharts(league) {
  const positions = Object.keys(ROSTER_TEMPLATE);
  for (const team of league.teams) {
    const roster = getRosterCandidates(league, team.id);
    if (!league.depthCharts[team.id]) league.depthCharts[team.id] = {};
    for (const position of positions) {
      if (!Array.isArray(league.depthCharts[team.id][position])) {
        league.depthCharts[team.id][position] = [];
      }
      const chart = league.depthCharts[team.id][position]
        .filter((id) => roster.some((player) => player.id === id && player.position === position));
      const missing = roster
        .filter((player) => player.position === position)
        .map((player) => player.id)
        .filter((id) => !chart.includes(id));
      league.depthCharts[team.id][position] = [...chart, ...missing];
    }
  }
}

function reserveContextForSession(session) {
  const campCuts = session.phase === 'offseason' && session.league.offseasonPipeline?.stage === 'camp-cuts';
  const upcoming = session.phase === 'postseason' && session.postseasonState?.status !== 'completed'
    ? session.getStandardElevationGame(session.controlledTeamId) : null;
  return { year: campCuts ? financialYearForLeague(session.league) : session.currentYear,
    week: campCuts ? 1 : upcoming ? footballGameMedicalWeek(upcoming) : session.currentWeek, phase: session.phase, campCuts };
}

function ensureDepthChartSnapShares(league) {
  const positions = Object.keys(ROSTER_TEMPLATE);
  if (!league.depthChartSnapShares || typeof league.depthChartSnapShares !== "object") {
    league.depthChartSnapShares = {};
  }
  for (const team of league.teams) {
    const roster = getRosterCandidates(league, team.id);
    if (!league.depthChartSnapShares[team.id] || typeof league.depthChartSnapShares[team.id] !== "object") {
      league.depthChartSnapShares[team.id] = {};
    }
    for (const position of positions) {
      const existing = league.depthChartSnapShares[team.id][position];
      const next = {};
      if (existing && typeof existing === "object" && !Array.isArray(existing)) {
        for (const [playerId, rawShare] of Object.entries(existing)) {
          const player = roster.find((entry) => entry.id === playerId);
          const share = Number(rawShare);
          if (!player || player.position !== position || !Number.isFinite(share)) continue;
          next[playerId] = Number(clamp(share, 0, 1).toFixed(3));
        }
      }
      league.depthChartSnapShares[team.id][position] = next;
    }
  }
}

function applyWeekMorale(league, weekResult) {
  const deltaByTeam = new Map();
  for (const game of weekResult.games) {
    if (!deltaByTeam.has(game.homeTeamId)) deltaByTeam.set(game.homeTeamId, 0);
    if (!deltaByTeam.has(game.awayTeamId)) deltaByTeam.set(game.awayTeamId, 0);
    if (game.isTie) continue;
    if (game.winnerId === game.homeTeamId) {
      deltaByTeam.set(game.homeTeamId, deltaByTeam.get(game.homeTeamId) + 2);
      deltaByTeam.set(game.awayTeamId, deltaByTeam.get(game.awayTeamId) - 2);
    } else {
      deltaByTeam.set(game.awayTeamId, deltaByTeam.get(game.awayTeamId) + 2);
      deltaByTeam.set(game.homeTeamId, deltaByTeam.get(game.homeTeamId) - 2);
    }
  }
  for (const [teamId, delta] of deltaByTeam.entries()) {
    const team = teamById(league, teamId);
    const modifiers = teamWorldStateModifiers(team, activeRosterPlayers(league, teamId));
    const appliedDelta = Math.round(delta * modifiers.moraleSwingMultiplier);
    for (const player of activeRosterPlayers(league, teamId)) {
      player.morale = clamp((player.morale || 72) + appliedDelta, 35, 99);
    }
  }
}

function waiverPriority(league) {
  return league.teams
    .slice()
    .sort(
      (a, b) =>
        a.season.wins - b.season.wins ||
        b.season.losses - a.season.losses ||
        a.season.pointsFor - b.season.pointsFor
    )
    .map((team) => team.id);
}

const ALL_PRO_COUNTS = {
  QB: 1,
  RB: 2,
  WR: 3,
  TE: 1,
  OL: 5,
  DL: 2,
  LB: 2,
  DB: 4,
  K: 1,
  P: 1
};

const PRO_BOWL_COUNTS = {
  QB: 3,
  RB: 4,
  WR: 6,
  TE: 3,
  OL: 8,
  DL: 6,
  LB: 6,
  DB: 8,
  K: 2,
  P: 2
};

function awardRowSummary(row) {
  if (!row) return null;
  return {
    playerId: row.playerId,
    player: row.player,
    team: row.tm,
    pos: row.pos,
    av: row.av || 0
  };
}

function uniqueBestRows(rows = []) {
  const byPlayer = new Map();
  for (const row of rows) {
    const current = byPlayer.get(row.playerId);
    if (!current || (row.av || 0) > (current.av || 0)) byPlayer.set(row.playerId, row);
  }
  return [...byPlayer.values()];
}

function sortRowsByAv(rows, fallback = () => 0) {
  // Final playerId tie-break makes award selection fully deterministic even
  // when two candidates tie on every stat term (otherwise the winner depends
  // on incidental stat-table ordering).
  return rows
    .slice()
    .sort(
      (a, b) =>
        (b.av || 0) - (a.av || 0) ||
        fallback(b) - fallback(a) ||
        (b.yds || 0) - (a.yds || 0) ||
        String(a.playerId || "").localeCompare(String(b.playerId || ""))
    );
}

function collectSeasonAvMap(session, year, seasonType = "regular") {
  const tables = [
    ...session.statBook.getPlayerSeasonTable("passing", { year, seasonType }),
    ...session.statBook.getPlayerSeasonTable("rushing", { year, seasonType }),
    ...session.statBook.getPlayerSeasonTable("receiving", { year, seasonType }),
    ...session.statBook.getPlayerSeasonTable("defense", { year, seasonType }),
    ...session.statBook.getPlayerSeasonTable("blocking", { year, seasonType }),
    ...session.statBook.getPlayerSeasonTable("kicking", { year, seasonType }),
    ...session.statBook.getPlayerSeasonTable("punting", { year, seasonType })
  ];
  return new Map(uniqueBestRows(tables).map((row) => [row.playerId, row]));
}

function selectAwardTeam(positionRows, counts) {
  const team1 = [];
  const team2 = [];
  const team3 = [];
  for (const [position, count] of Object.entries(counts)) {
    const pool = sortRowsByAv(positionRows[position] || [], (row) => row.td || row.sacks || row.int || row.rate || 0);
    team1.push(...pool.slice(0, count).map(awardRowSummary));
    team2.push(...pool.slice(count, count * 2).map(awardRowSummary));
    team3.push(...pool.slice(count * 2, count * 3).map(awardRowSummary));
  }
  return { team1, team2, team3 };
}

function selectProBowl(positionRows, counts, excludedIds = new Set()) {
  const selections = [];
  for (const [position, count] of Object.entries(counts)) {
    const pool = sortRowsByAv(positionRows[position] || [], (row) => row.td || row.sacks || row.int || row.rate || 0)
      .filter((row) => !excludedIds.has(row.playerId))
      .slice(0, count)
      .map(awardRowSummary);
    selections.push(...pool);
  }
  return selections;
}

function buildSuperBowlAwardSummary(session, playoffResult) {
  const superBowlGame = (playoffResult?.gameArchiveEntries || []).find((game) => game.label === "super-bowl");
  const boxScore = superBowlGame?.boxScore || null;
  const championTeamId = playoffResult?.superBowl?.championTeamId || null;
  if (!boxScore) {
    return {
      championTeamId,
      runnerUpTeamId: playoffResult?.superBowl?.runnerUpTeamId || null,
      finalScore: championScoreline(playoffResult?.superBowl),
      MVP: null,
      pivotalMoment: ""
    };
  }

  // S63: the impact weights moved to src/stats/gameImpact.js so the post-game
  // press room resolves the same top performer this ballot does. One game, one
  // most-valuable performance — the podium and the MVP cannot disagree.
  const mvp = topGamePerformer(boxScore, { teamId: championTeamId || null });

  const scoringSummary = boxScore.scoringSummary || [];
  const pivotalMoment = [...scoringSummary]
    .reverse()
    .find((entry) => entry.teamId === championTeamId)
    || scoringSummary[scoringSummary.length - 1]
    || null;

  return {
    championTeamId,
    runnerUpTeamId: playoffResult?.superBowl?.runnerUpTeamId || null,
    finalScore: championScoreline(playoffResult?.superBowl),
    MVP: mvp
      ? {
          playerId: mvp.playerId,
          player: mvp.player,
          team: mvp.team,
          pos: mvp.pos,
          score: Number(mvp.score.toFixed(1))
        }
      : null,
    pivotalMoment: pivotalMoment
      ? `${pivotalMoment.quarterLabel || "Q4"} ${pivotalMoment.clock || ""} ${pivotalMoment.description || ""}`.trim()
      : ""
  };
}

/**
 * The earliest season this player has a stat record for, or null if he has never
 * recorded one. Rookie-of-the-Year eligibility derives from this rather than
 * from a season counter that is advanced at a different point in the calendar.
 */
function firstRecordedSeason(player) {
  let earliest = null;
  for (const key of Object.keys(player?.seasonStats || {})) {
    const seasonYear = Number(key);
    if (!Number.isFinite(seasonYear)) continue;
    if (earliest === null || seasonYear < earliest) earliest = seasonYear;
  }
  return earliest;
}

function estimateAwards(session, year, playoffResult = null) {
  const seasonType = "regular";
  const passing = session.statBook.getPlayerSeasonTable("passing", { year, seasonType });
  const rushing = session.statBook.getPlayerSeasonTable("rushing", { year, seasonType });
  const receiving = session.statBook.getPlayerSeasonTable("receiving", { year, seasonType });
  const blocking = session.statBook.getPlayerSeasonTable("blocking", { year, seasonType });
  const defense = session.statBook.getPlayerSeasonTable("defense", { year, seasonType });
  const kicking = session.statBook.getPlayerSeasonTable("kicking", { year, seasonType });
  const punting = session.statBook.getPlayerSeasonTable("punting", { year, seasonType });
  // S71: a rookie is someone whose first recorded season IS this one. The old
  // test was `seasonsPlayed <= 1`, but `seasonsPlayed` is incremented in the
  // offseason, so at ballot time a genuine rookie sits at 0 and a second-year
  // player sits at 1 — the filter admitted both. The measured consequence was
  // that the league MVP also won Offensive Rookie of the Year in 7 of 8 seasons.
  // Deriving eligibility from the stat record instead of a counter cannot drift.
  const rookies = new Set(
    session.league.players
      .filter((player) => player.status === "active" && firstRecordedSeason(player) === year)
      .map((p) => p.id)
  );
  // MVP/OPOY/ROY are skill-position awards: an OL who recorded a single catch
  // must not enter this pool carrying blocking-derived AV (OL are honored via
  // the All-Pro/Pro-Bowl position rows built from the blocking table).
  const skillPositions = new Set(["QB", "RB", "WR", "TE"]);
  const offensivePool = uniqueBestRows(
    [...passing, ...rushing, ...receiving].filter((row) => skillPositions.has(row.pos))
  );
  const defensivePool = uniqueBestRows(defense.filter((row) => DEFENSIVE_AV_POSITIONS.has(row.pos)));
  const specialPool = [...kicking, ...punting];
  const mvp = sortRowsByAv(offensivePool, (row) => (row.pos === "QB" ? 1 : 0))[0] || null;
  const opoy = sortRowsByAv(
    offensivePool.filter((row) => row.playerId !== mvp?.playerId),
    (row) => row.td || 0
  )[0] || mvp;
  const dpoy = sortRowsByAv(defensivePool)[0] || null;
  const oroy = sortRowsByAv(offensivePool.filter((row) => rookies.has(row.playerId)), (row) => row.td || 0)[0] || null;
  const droy = sortRowsByAv(defensivePool.filter((row) => rookies.has(row.playerId)), (row) => (row.sacks || 0) + (row.int || 0))[0] || null;
  const roy = sortRowsByAv([oroy, droy].filter(Boolean))[0] || null;
  const bestQb = sortRowsByAv(
    passing.filter((row) => row.pos === "QB"),
    (row) => row.rate || 0
  )[0] || null;
  const previousAv = collectSeasonAvMap(session, year - 1, seasonType);
  const comebackCandidates = [...offensivePool, ...defensivePool, ...specialPool]
    .map((row) => ({
      row,
      prior: previousAv.get(row.playerId) || null
    }))
    .filter(({ row, prior }) => prior && (prior.g || 0) <= 10)
    .sort((a, b) => ((b.row.av || 0) - (b.prior?.av || 0)) - ((a.row.av || 0) - (a.prior?.av || 0)) || (b.row.av || 0) - (a.row.av || 0));
  const improvedCandidates = [...offensivePool, ...defensivePool, ...specialPool]
    .map((row) => ({
      row,
      prior: previousAv.get(row.playerId) || null
    }))
    .filter(({ row, prior }) => prior && (row.av || 0) >= 4)
    .sort((a, b) => ((b.row.av || 0) - (b.prior?.av || 0)) - ((a.row.av || 0) - (a.prior?.av || 0)) || (b.row.av || 0) - (a.row.av || 0));

  const positionRows = {
    QB: passing.filter((row) => row.pos === "QB"),
    RB: offensivePool.filter((row) => row.pos === "RB"),
    WR: offensivePool.filter((row) => row.pos === "WR"),
    TE: offensivePool.filter((row) => row.pos === "TE"),
    OL: blocking.filter((row) => row.pos === "OL"),
    DL: defense.filter((row) => row.pos === "DL"),
    LB: defense.filter((row) => row.pos === "LB"),
    DB: defense.filter((row) => row.pos === "DB"),
    K: kicking.filter((row) => row.pos === "K"),
    P: punting.filter((row) => row.pos === "P")
  };
  const allPro = selectAwardTeam(positionRows, ALL_PRO_COUNTS);
  const allProIds = new Set([...allPro.team1, ...allPro.team2, ...allPro.team3].map((row) => row?.playerId).filter(Boolean));
  const proBowl = selectProBowl(positionRows, PRO_BOWL_COUNTS, allProIds);
  const superBowl = buildSuperBowlAwardSummary(session, playoffResult);

  const award = {
    year,
    stage: "season-awards",
    MVP: awardRowSummary(mvp),
    OPOY: awardRowSummary(opoy),
    DPOY: awardRowSummary(dpoy),
    OROY: awardRowSummary(oroy),
    DROY: awardRowSummary(droy),
    ROY: awardRowSummary(roy),
    CPOY: awardRowSummary(comebackCandidates[0]?.row || null),
    MostImproved: awardRowSummary(improvedCandidates[0]?.row || null),
    BestQB: awardRowSummary(bestQb),
    AllPro1: allPro.team1,
    AllPro2: allPro.team2,
    AllPro3: allPro.team3,
    ProBowl: proBowl,
    SuperBowl: superBowl
  };
  session.league.awards.push(award);
  return award;
}

// Snapshot restoration constructs sessions through Object.create; an external
// WeakMap gives restored sessions the same default without a private-field brand
// or any persistent/forgeable grant of front-office authority.
const wholeSeasonManagementDepth = new WeakMap();
function managementExclusions(session, { freeAgency = false } = {}) {
  if (!session.controlledTeamId) return [];
  const prohibited = freeAgency && !session.getChallengeRestrictions(session.controlledTeamId).allowUserFreeAgency;
  return !wholeSeasonManagementDepth.get(session) || prohibited ? [session.controlledTeamId] : [];
}

export class GameSession {

  constructor({
    rng,
    rngStreams = null,
    startYear = 2026,
    mode = "drive",
    importedPlayers = [],
    controlledTeamId = "BUF",
    realismProfile = null,
    careerRealismProfile = null,
    customSetupInputs = false
  }) {
    this.rng = rng;
    this.rngStreams = rngStreams || new RNGStreams(this.rng.seed, this.rng.constructor);
    this.modules = createSessionModules(this);
    this.mode = mode;
    this.startYear = startYear;
    this.currentYear = startYear;
    this.seasonsSimulated = 0;
    this.previousDivisionRanks = null;
    this.lastCalibrationReport = null;
    this.lastRealismVerificationReport = null;
    this.realismVerificationHistory = [];
    this.realismProfile = realismProfile || PFR_RECENT_WEIGHTED_PROFILE;
    this.careerRealismProfile = careerRealismProfile || PFR_CAREER_WEIGHTED_PROFILE;

    this.league = createLeagueBase(startYear, this.rng);
    if (customSetupInputs || importedPlayers.length > 0
      || (realismProfile && realismProfile !== PFR_RECENT_WEIGHTED_PROFILE)
      || (careerRealismProfile && careerRealismProfile !== PFR_CAREER_WEIGHTED_PROFILE)) this.league.customSetupInputs = true;
    this.services = createServices(this, {
      clamp,
      ensureDepthCharts,
      evaluateTradeValue,
      isTradeValueAcceptable,
      pickTradeValueForTeam,
      playerTradeValueForTeam,
      recalculateAllTeamRatings,
      teamPlayersAll,
      teamTransactionAiProfile
    });
    initializeLeagueRoster({ league: this.league, importedPlayers, rng: this.rng });
    ensureLeagueRuntime(this.league);
    this.initializeLeagueSystems();
    for (const player of this.league.players) ensurePlayerRuntime(player, this.rng);
    ensureDepthCharts(this.league);
    ensureDepthChartSnapShares(this.league);

    recalculateAllTeamRatings(this.league);
    this.statBook = new StatBook(this.league);
    // S113: stat tables show other clubs' potential through the same scouting lens.
    this.statBook.potentialView = (player) => this.visiblePotential(player);
    this.controlledTeamId = teamById(this.league, controlledTeamId)?.id || this.league.teams[0].id;

    this.phase = seasonOpeningPhaseId(this.sportRules.calendar);
    this.currentWeek = 1;
    this.seasonSchedule = [];
    this.weekResultsCurrentSeason = [];
    this.latestPostseason = null;
    this.postseasonState = null;
    this.lastAwardSummary = null;
    this.pendingSeasonWrap = null;

    this.startSeason(this.currentYear);
    this.rebuildLookupIndexes();
    // The career state exists from day one, so no later read has to create it.
    this.getGmCareer();
  }

  /**
   * S116: the rules of this league's sport. A getter rather than a field so the
   * constructor and fromSnapshot (Object.create) paths can never disagree.
   */
  get sportRules() {
    return getSportRules(this.league?.sportId);
  }

  static fromSnapshot(snapshot, rngFactory) {
    snapshot=expandSnapshotIdentityMetadata(snapshot);
    // Direct transaction/what-if restores also use this seam, not only imports
    // routed through migrateSnapshot. StatBook always sees complete live stats.
    validateSnapshotVisualIdentity(snapshot);
    if ((snapshot.league?.sportId || 'football') === 'football') validateSnapshotPostseasonRecovery(snapshot);
    validateSnapshotPlayerService(snapshot);
    validateSnapshotPracticeContracts(snapshot);
    validateSnapshotStandardElevations(snapshot);
    validateSnapshotAdmittedInjuryContinuations(snapshot);
    validateSnapshotAdmittedInjuryPayroll(snapshot);
    validateSnapshotOffseasonMedicalCalendar(snapshot);
    validateActiveInactiveHistory(snapshot.league);
    validateReserveListState(snapshot);
    snapshot = expandSnapshotStats(expandSnapshotMeasurementProvenance(expandSnapshotPensionService(snapshot)));
    const session = Object.create(GameSession.prototype);
    Object.assign(session, snapshot);
    // Freeze old saves on their original economic basis and deadline before
    // normalizers merge the new-game defaults. Explicit saved rules win.
    if (!session.league.capModel) session.league.capModel = legacySalaryCapModel(session.startYear);
    if (!session.league.rulesModelVersion && session.league.settings?.tradeDeadlineWeek == null) {
      session.league.settings = { ...(session.league.settings || {}), tradeDeadlineWeek: 11 };
    }
    // S101 — the constructor normalizes the league BEFORE building the StatBook
    // (see above); this path did it after, so `new StatBook(session.league)`
    // reached `reindexPlayers` first and threw `retiredPlayers is not iterable`
    // on any payload missing an array the snapshot happened not to carry. The
    // normalizer is idempotent, so restoring the constructor's ordering here is
    // the root fix; the later call is left in place beside initializeLeagueSystems.
    ensureLeagueRuntime(session.league);
    session.schemaVersion = Number(snapshot.schemaVersion || LATEST_SNAPSHOT_SCHEMA_VERSION);
    session.rng = rngFactory(snapshot.rngSeed);
    session.rngStreams = RNGStreams.fromSnapshot(
      snapshot.rngStreams || { baseSeed: snapshot.rngSeed, streamSeeds: {} },
      session.rng.constructor
    );
    session.modules = createSessionModules(session);
    // Restored sessions must carry the same strategy bag as constructed ones —
    // without it TradeService.evaluate crashes on any snapshot-restored session
    // (browser reload, advance-week transaction clone). Latent until S62's
    // weekly market/offer hooks exercised trades inside the transaction clone.
    session.services = createServices(session, {
      clamp,
      ensureDepthCharts,
      evaluateTradeValue,
      isTradeValueAcceptable,
      pickTradeValueForTeam,
      playerTradeValueForTeam,
      recalculateAllTeamRatings,
      teamPlayersAll,
      teamTransactionAiProfile
    });
    session.statBook = new StatBook(session.league);
    session.statBook.teamSeasonArchive = snapshot.teamSeasonArchive || [];
    // Restored sessions keep the scouting lens on stat tables (S113 review fix).
    session.statBook.potentialView = (player) => session.visiblePotential(player);
    session.realismProfile = snapshot.realismProfile || PFR_RECENT_WEIGHTED_PROFILE;
    session.careerRealismProfile = snapshot.careerRealismProfile || PFR_CAREER_WEIGHTED_PROFILE;
    session.lastRealismVerificationReport = snapshot.lastRealismVerificationReport || null;
    session.realismVerificationHistory = Array.isArray(snapshot.realismVerificationHistory)
      ? snapshot.realismVerificationHistory.slice(-5)
      : Array.isArray(snapshot.lastRealismVerificationReport?.progressionHistory)
        ? snapshot.lastRealismVerificationReport.progressionHistory.slice(-5)
        : [];
    session.pendingSeasonWrap = snapshot.pendingSeasonWrap || null;
    session.postseasonState = snapshot.postseasonState || null;
    session.statBook.reindexPlayers();
    ensureLeagueRuntime(session.league);
    session.initializeLeagueSystems();
    for (const player of [...session.league.players, ...session.league.retiredPlayers]) ensurePlayerRuntime(player);
    ensureDepthCharts(session.league);
    ensureDepthChartSnapShares(session.league);
    session.rebuildLookupIndexes();
    // Repair a legacy in-season save once. Existing upcoming/frozen boards
    // remain authoritative; ordinary restoration must not reroll prospects.
    if (['regular-season', 'postseason', 'season-awards'].includes(session.phase)
      && (!session.league.pendingDraft || Number(session.league.pendingDraft.year) < session.currentYear + 1)) {
      session.prepareDraft({ scoutingOnly: true });
    } else if (['regular-season', 'postseason', 'season-awards'].includes(session.phase)
      && session.league.pendingDraft?.scoutingOnly == null) {
      // Older saves can already contain this year's upcoming class. Preserve
      // that class (including any frozen picks) but do not open its clock.
      session.league.pendingDraft.scoutingOnly = true;
    }
    // Saves from before GM careers existed get the declared shape here, once:
    // employed at the controlled club, no warnings on file, nothing else moved.
    session.getGmCareer();
    return session;
  }

  rebuildLookupIndexes() {
    const playersByTeamId = new Map();
    for (const player of this.league.players || []) {
      if (!playersByTeamId.has(player.teamId)) playersByTeamId.set(player.teamId, []);
      playersByTeamId.get(player.teamId).push(player);
    }
    for (const players of playersByTeamId.values()) {
      players.sort((a, b) => (b.overall || 0) - (a.overall || 0));
    }
    this.lookupIndexes = {
      teamsById: new Map((this.league.teams || []).map((team) => [team.id, team])),
      playersById: new Map((this.league.players || []).map((player) => [player.id, player])),
      retiredPlayersById: new Map((this.league.retiredPlayers || []).map((player) => [player.id, player])),
      draftPicksById: new Map((this.league.draftPicks || []).map((pick) => [pick.id, pick])),
      playersByTeamId
    };
    return this.lookupIndexes;
  }

  getLookupIndexes() {
    return this.lookupIndexes || this.rebuildLookupIndexes();
  }

  getTeamById(teamId) {
    return this.getLookupIndexes().teamsById.get(teamId) || null;
  }

  getPlayerById(playerId, { includeRetired = false } = {}) {
    const indexes = this.getLookupIndexes();
    return indexes.playersById.get(playerId) || (includeRetired ? indexes.retiredPlayersById.get(playerId) : null) || null;
  }

  getDraftPickById(pickId) {
    return this.getLookupIndexes().draftPicksById.get(pickId) || null;
  }

  getTeamPlayersById(teamId) {
    return (this.getLookupIndexes().playersByTeamId.get(teamId) || []).filter((player) => player.teamId === teamId);
  }

  toSnapshot() {
    const controlledTeam = this.getControlledTeam();
    return compactSnapshotIdentityMetadata(compactSnapshotPensionService(compactSnapshotMeasurementProvenance(compactSnapshotStats({
      schemaVersion: LATEST_SNAPSHOT_SCHEMA_VERSION,
      rngSeed: this.rng.seed,
      rngStreams: this.rngStreams?.toSnapshot?.() || { baseSeed: this.rng.seed, streamSeeds: {} },
      mode: this.mode,
      startYear: this.startYear,
      currentYear: this.currentYear,
      seasonsSimulated: this.seasonsSimulated,
      previousDivisionRanks: this.previousDivisionRanks,
      lastCalibrationReport: this.lastCalibrationReport,
      lastRealismVerificationReport: this.lastRealismVerificationReport,
      realismVerificationHistory: this.realismVerificationHistory,
      realismProfile: this.realismProfile,
      careerRealismProfile: this.careerRealismProfile,
      league: this.league,
      controlledTeamId: this.controlledTeamId,
      controlledTeamName: controlledTeam?.name || null,
      controlledTeamAbbrev: controlledTeam?.abbrev || controlledTeam?.id || null,
      phase: this.phase,
      currentWeek: this.currentWeek,
      seasonSchedule: this.seasonSchedule,
      weekResultsCurrentSeason: this.weekResultsCurrentSeason,
      // S86 [audit #6] — persist the postseason WITHOUT its gameArchiveEntries.
      // Those 13 entries carry full play-by-play and are already stored by
      // archiveGameResults, where retention trims them; keeping a second
      // untrimmed copy cost a measured 1.09 MB against a 5 MB browser budget.
      // Only .bracket and .superBowl are read on the restore path.
      latestPostseason: leanPostseason(this.latestPostseason),
      postseasonState: this.postseasonState,
      lastAwardSummary: this.lastAwardSummary,
      pendingSeasonWrap: this.pendingSeasonWrap,
      teamSeasonArchive: this.statBook.teamSeasonArchive
    }))));
  }

  initializeLeagueSystems() {
    ensureLeagueRuntime(this.league);
    for (const team of this.league.teams) {
      if (!team.staff || STAFF_ROLE_KEYS.some((role) => !team.staff?.[role])) {
        team.staff = buildStaffProfile(this.rng, team.staff, { nameSeedKey: staffSeedKey(this.league, team.id) });
      }
      team.owner = buildOwnerProfile(this.rng, team.owner);
      applyStaffToCoaching(team);
      if (!team.strategyProfile) {
        const roster = teamPlayersAll(this.league, team.id);
        team.strategyProfile = computeTeamStrategyProfile(team, roster);
      }
      const roster = teamPlayersAll(this.league, team.id);
      for (const player of roster) {
        player.schemeFit = computeSchemeFit(player, team);
      }
      team.chemistry = computeTeamChemistry(roster, team);
      team.schemeIdentity = schemeIdentityLabel(team);
      team.cultureProfile = cultureIdentity(team, roster);
      team.weeklyPlan = this.buildWeeklyPlan(team.id);
    }
    this.ensureDraftPickAssets();
    if (!this.league.offseasonPipeline || this.league.offseasonPipeline.year !== this.currentYear) {
      this.league.offseasonPipeline = defaultOffseasonPipeline(this.currentYear, this.sportRules.calendar);
    }
  }

  logNews(headline, details = {}) {
    const entry = {
      id: `NEWS-${this.currentYear}-${this.currentWeek}-${this.league.newsFeed.length + 1}`,
      year: this.currentYear,
      week: this.currentWeek,
      phase: this.phase,
      headline,
      details
    };
    this.league.newsFeed.push(entry);
    if (this.league.newsFeed.length > 2000) this.league.newsFeed = this.league.newsFeed.slice(-2000);
    this.appendEvent("news", entry);
    return entry;
  }

  appendEvent(type, payload = {}) {
    if (!Array.isArray(this.league.eventLog)) this.league.eventLog = [];
    const entry = {
      id: `EV-${this.currentYear}-${this.currentWeek}-${this.league.eventLog.length + 1}`,
      ts: Date.now(),
      year: this.currentYear,
      week: this.currentWeek,
      phase: this.phase,
      type,
      payload
    };
    this.league.eventLog.push(entry);
    if (this.league.eventLog.length > 10_000) this.league.eventLog = this.league.eventLog.slice(-10_000);
    return entry;
  }

  getEventLog({ limit = 250, type = null, year = null } = {}) {
    const safeLimit = normalizeCount(limit, 1, 3000, 250);
    return (this.league.eventLog || [])
      .slice()
      .reverse()
      .filter((entry) => (!type ? true : entry.type === type))
      .filter((entry) => (year == null ? true : entry.year === year))
      .slice(0, safeLimit);
  }

  trackCounter(name, delta = 1) {
    if (!this.league.observability) this.league.observability = { counters: {}, timings: {}, lastUpdated: Date.now() };
    this.league.observability.counters[name] = (this.league.observability.counters[name] || 0) + delta;
    this.league.observability.lastUpdated = Date.now();
  }

  trackTiming(name, ms) {
    if (!this.league.observability) this.league.observability = { counters: {}, timings: {}, lastUpdated: Date.now() };
    const t = this.league.observability.timings[name] || { count: 0, totalMs: 0, avgMs: 0 };
    t.count += 1;
    t.totalMs += Math.max(0, Number(ms || 0));
    t.avgMs = Number((t.totalMs / t.count).toFixed(2));
    this.league.observability.timings[name] = t;
    this.league.observability.lastUpdated = Date.now();
  }

  getObservability() {
    return this.league.observability || { counters: {}, timings: {}, lastUpdated: Date.now() };
  }

  getNewsFeed({ limit = 80, year = null, teamId = null } = {}) {
    const safeLimit = normalizeCount(limit, 1, 500, 80);
    return this.league.newsFeed
      .slice()
      .reverse()
      .filter((entry) => (year == null ? true : entry.year === year))
      .filter((entry) => (!teamId ? true : entry.details?.teamId === teamId || entry.details?.teamA === teamId || entry.details?.teamB === teamId))
      .slice(0, safeLimit);
  }

  ensureDraftPickAssets() {
    if (!Array.isArray(this.league.draftPicks)) this.league.draftPicks = [];
    // Retire picks whose draft has been held. Nothing ever consumed a pick
    // before S67 and nothing ever pruned one, so the ledger grew by 224 rows a
    // season forever — 1,344 rows after three seasons, inside the save budget
    // S65 spent a whole session reclaiming. Self-healing: a legacy snapshot
    // reclaims its accumulated rows the first time this runs.
    const retained = this.league.draftPicks.filter((pick) => Number(pick.year) > this.currentYear);
    if (retained.length !== this.league.draftPicks.length) {
      this.league.draftPicks = retained;
      this.lookupIndexes = null;
    }
    const existing = new Set(this.league.draftPicks.map((pick) => `${pick.year}-${pick.originalTeamId}-${pick.round}`));
    for (let year = this.currentYear + 1; year <= this.currentYear + PICK_ASSET_HORIZON_YEARS; year += 1) {
      for (const team of this.league.teams) {
        for (let round = 1; round <= this.sportRules.draft.rounds; round += 1) {
          const key = `${year}-${team.id}-${round}`;
          if (existing.has(key)) continue;
          this.league.draftPicks.push({
            id: `PICK-${year}-${team.id}-R${round}`,
            year,
            round,
            originalTeamId: team.id,
            ownerTeamId: team.id,
            originalPickIndex: this.rng.int(1, 32),
            baseYear: this.currentYear,
            conditions: null
          });
        }
      }
    }
  }

  /**
   * The draft order, derived from who owns the picks (S67).
   *
   * Until S67 this was `sortStandings(teams).reverse()` — a bare 32-team
   * round-robin walked with `% 32` for all seven rounds — so `ownerTeamId` was
   * never read and a traded first round pick still selected for the team that
   * traded it away. Slot within a round comes from the ORIGINAL team's finish,
   * which is what makes a pick worth trading for. Compensatory picks are
   * appended to the end of their round, as in the real draft.
   *
   * If the ledger has no picks for the year (a pre-ledger save, or a year past
   * the asset horizon) the legacy standings round-robin is synthesized instead,
   * so an old snapshot still drafts rather than stalling on an empty board.
   */
  buildDraftOrder(year) {
    const standings = sortStandings(this.league.teams).slice().reverse();
    const slotByTeam = new Map(standings.map((team, index) => [team.id, index + 1]));
    const fallbackOrder = standings.map((team) => team.id);
    const ledgerPicks = (this.league.draftPicks || []).filter(
      (pick) => pick.year === year && pick.consumed !== true
    );

    if (!ledgerPicks.length) {
      const slots = [];
      for (let round = 1; round <= this.sportRules.draft.rounds; round += 1) {
        fallbackOrder.forEach((teamId, index) => {
          slots.push({
            pickId: null,
            round,
            slot: index + 1,
            teamId,
            originalTeamId: teamId,
            acquired: false,
            compensatory: false
          });
        });
      }
      return { slots, source: "standings-fallback" };
    }

    const slots = ledgerPicks
      .map((pick) => ({
        pickId: pick.id,
        round: pick.round,
        slot: slotByTeam.get(pick.originalTeamId) ?? (pick.originalPickIndex || 32),
        teamId: pick.ownerTeamId || pick.originalTeamId,
        originalTeamId: pick.originalTeamId,
        acquired: (pick.ownerTeamId || pick.originalTeamId) !== pick.originalTeamId,
        compensatory: false
      }))
      .sort(
        (a, b) =>
          a.round - b.round ||
          a.slot - b.slot ||
          String(a.originalTeamId).localeCompare(String(b.originalTeamId))
      );

    const comp = (this.league.compensatoryPicks || [])
      .filter((pick) => pick.year === year)
      .map((pick) => ({
        pickId: pick.id,
        round: pick.round,
        // Compensatory picks sit after every regular selection in their round.
        slot: 1000 + (slotByTeam.get(pick.teamId) ?? 32),
        teamId: pick.teamId,
        originalTeamId: pick.teamId,
        acquired: false,
        compensatory: true
      }));

    const merged = [...slots, ...comp].sort(
      (a, b) =>
        a.round - b.round ||
        a.slot - b.slot ||
        String(a.originalTeamId).localeCompare(String(b.originalTeamId))
    );
    return { slots: merged, source: "pick-ledger" };
  }

  getDraftPickAssets(teamId = null, { year = null } = {}) {
    this.ensureDraftPickAssets();
    return this.league.draftPicks
      .filter((pick) => (teamId ? pick.ownerTeamId === teamId : true))
      // S67: a pick for a draft that already happened is not an asset. Before
      // the year floor a 2027 first round pick was still a live trade chip in
      // 2029, priced normally by pickTradeValueForTeam.
      .filter((pick) => pick.consumed !== true && pick.year > this.currentYear)
      .filter((pick) => (year == null ? true : pick.year === year))
      .sort((a, b) => a.year - b.year || a.round - b.round || a.originalPickIndex - b.originalPickIndex)
      .map((pick) => ({
        ...pick,
        value: pickAssetValue(pick)
      }));
  }

  getLeagueSettings() {
    return resolveLeagueSettings(this.league.settings || {}, this.league.settings || DEFAULT_LEAGUE_SETTINGS);
  }

  updateLeagueSettings(patch = {}) {
    const previous = this.getLeagueSettings();
    const next = resolveLeagueSettings(patch, previous);
    if (challengeGameplaySettingsChanged(previous, next)) invalidateChallengeSetup(this, "settings-changed");
    this.league.settings = next;
    if (!this.league.scouting) this.league.scouting = { teams: {}, weeklyPoints: next.scoutingWeeklyPoints };
    this.league.scouting.weeklyPoints = next.scoutingWeeklyPoints;
    // Mid-game difficulty change (S70): re-materialize the one preset lever
    // that lives outside league.settings (the controlled owner's patience),
    // and announce the shift as a receipted league event — never silently.
    if (patch.difficultyPreset != null && next.difficultyPreset !== previous.difficultyPreset) {
      const team = this.league.teams?.find((row) => row.id === this.controlledTeamId);
      if (team?.owner) {
        team.owner.patience = clamp(Number(next.ownerPatience ?? 0.55), 0.05, 0.95);
      }
      this.logNews(`Front office difficulty set to ${next.difficultyPreset}`, {
        kind: "difficulty-change",
        from: previous.difficultyPreset,
        to: next.difficultyPreset,
        ownerPatience: team?.owner?.patience ?? null
      });
    }
    if (patch.adaptiveDifficulty != null && next.adaptiveDifficulty !== previous.adaptiveDifficulty) {
      this.logNews(
        next.adaptiveDifficulty
          ? "Adaptive League enabled — rival pressure will track your results within bounded bands"
          : "Adaptive League disabled — difficulty levers hold at their preset values",
        { kind: "adaptive-difficulty-toggle", enabled: next.adaptiveDifficulty }
      );
    }
    return next;
  }

  getEraProfile() {
    const key = this.league.settings?.eraProfile || "modern";
    return { key, ...(ERA_PROFILES[key] || ERA_PROFILES.modern) };
  }

  getChallengeRestrictions(teamId = this.controlledTeamId) {
    const settings = this.getLeagueSettings();
    const appliesToTeam = teamId === this.controlledTeamId;
    return {
      appliesToTeam,
      allowUserFreeAgency: !appliesToTeam || settings.allowUserFreeAgency !== false,
      allowTop10PickTrading: !appliesToTeam || settings.allowTop10PickTrading !== false,
      challengeMode: settings.challengeMode || "open"
    };
  }

  getWeeklyScoutingPointGrant(teamId = this.controlledTeamId) {
    const base = Number(this.league.scouting?.weeklyPoints || 12);
    const team = teamById(this.league, teamId);
    const modifiers = teamWorldStateModifiers(team, team ? teamPlayersAll(this.league, teamId) : []);
    return clamp(Math.round(base + modifiers.scoutingWeeklyBonus), 4, 30);
  }

  buildWeeklyPlan(teamId = this.controlledTeamId, opponentIdOverride = null) {
    const team = teamById(this.league, teamId);
    if (!team) return null;
    const roster = teamPlayersAll(this.league, teamId);
    const weekBlock =
      this.seasonSchedule?.find((entry) => entry.week === this.currentWeek) || this.seasonSchedule?.[this.currentWeek - 1] || null;
    const matchup = weekBlock?.games?.find((game) => game.homeTeamId === teamId || game.awayTeamId === teamId) || null;
    const opponentId = opponentIdOverride || (matchup ? (matchup.homeTeamId === teamId ? matchup.awayTeamId : matchup.homeTeamId) : null);
    const opponent = opponentId ? teamById(this.league, opponentId) : null;
    const opponentRoster = opponent ? teamPlayersAll(this.league, opponentId) : [];
    return buildWeeklyMatchPlan(team, roster, opponent, opponentRoster);
  }
  getOpeningContractProgress() {
    const receipt = this.league.startScenarioReceipt || null;
    if (!receipt || receipt.teamId !== this.controlledTeamId) return null;
    const team = teamById(this.league, this.controlledTeamId);
    const appliedYear = Number(receipt.appliedAt?.year ?? this.startYear);
    const appliedWeek = Number(receipt.appliedAt?.week ?? 1);
    const resultWeek = (this.weekResultsCurrentSeason || []).find((entry) =>
      Number(entry.week) >= appliedWeek
      && (entry.games || []).some((game) => game.homeTeamId === this.controlledTeamId || game.awayTeamId === this.controlledTeamId)
    ) || null;
    const game = resultWeek?.games?.find((entry) => entry.homeTeamId === this.controlledTeamId || entry.awayTeamId === this.controlledTeamId) || null;
    const tacticalFilm = (this.league.tacticalFilmLog || []).find((entry) =>
      entry.teamId === this.controlledTeamId && Number(entry.year) === appliedYear && Number(entry.week) === Number(resultWeek?.week)
    ) || null;
    const weeklyPlan = team?.weeklyPlan || null;
    const currentWeek = Math.max(appliedWeek, Number(this.currentWeek) || appliedWeek);
    const appliedSchedule = (this.seasonSchedule || []).find((entry) => Number(entry.week) === appliedWeek) || null;
    const appliedGameScheduled = Boolean(appliedSchedule?.games?.some((entry) =>
      entry.homeTeamId === this.controlledTeamId || entry.awayTeamId === this.controlledTeamId
    ));
    // S101 — `buildWeeklyMatchPlan` emits `opponentTeamId` (see :788 and :971);
    // this read used `opponentId`, and `|| null` laundered the permanent absence
    // into a silent no-op, so every onboarding string written to name the
    // opponent has dropped it for the whole life of the feature.
    const nextOpponent = weeklyPlan?.opponentTeamId || null;
    const waitingDetail = currentWeek > appliedWeek
      ? `${appliedGameScheduled ? `No controlled-team result was recorded for Week ${appliedWeek}.` : `Week ${appliedWeek} was a scheduled bye.`} Week ${currentWeek}${nextOpponent ? ` vs ${nextOpponent}` : ""} is the next source gate.`
      : `Week ${appliedWeek}${nextOpponent ? ` vs ${nextOpponent}` : ""} is ready to play`;
    const waitingAction = currentWeek > appliedWeek
      ? `Commit your tactic for Week ${currentWeek}${nextOpponent ? ` vs ${nextOpponent}` : ""} and play your first game.`
      : "Play the opening week to earn your first result.";
    const isHome = game?.homeTeamId === this.controlledTeamId;
    const teamScore = game ? Number(isHome ? game.homeScore : game.awayScore) : null;
    const opponentScore = game ? Number(isHome ? game.awayScore : game.homeScore) : null;
    const opponentId = game ? (isHome ? game.awayTeamId : game.homeTeamId) : (weeklyPlan?.opponentTeamId || null);
    const result = game
      ? {
          verdict: game.isTie || teamScore === opponentScore ? "T" : teamScore > opponentScore ? "W" : "L",
          teamScore,
          opponentScore,
          opponentId,
          week: Number(resultWeek.week),
          tactic: tacticalFilm?.label || null,
          tacticalVerdict: tacticalFilm?.observed || null
        }
      : null;
    const ownerExpectation = team?.owner?.expectation || null;
    return {
      status: result ? "completed" : "active",
      appliedAt: { year: appliedYear, week: appliedWeek },
      steps: [
        { id: "pressure", label: "Accept the pressure", complete: true, detail: receipt.effects?.pressure?.mandate || ownerExpectation?.mandate || "Owner mandate accepted" },
        { id: "plan", label: "Set the weekly intent", complete: Boolean(weeklyPlan), detail: result
          ? receipt.effects?.weeklyPlan?.summary || tacticalFilm?.label || 'Opening plan applied'
          : weeklyPlan?.summary || "Matchup plan pending" },
        { id: "receipt", label: "Play your first game", complete: Boolean(result), detail: result ? `${result.verdict} ${result.teamScore}-${result.opponentScore} vs ${result.opponentId}` : waitingDetail }
      ],
      nextAction: result ? "Review the evidence and choose the next franchise decision." : waitingAction,
      ownerPressure: ownerExpectation ? { mandate: ownerExpectation.mandate || null, trend: ownerExpectation.trend || "watch", heat: ownerExpectation.heat ?? null } : null,
      result
    };
  }

  /**
   * The league's own development centres, measured once per league revision.
   *
   * Derived state, never persisted: a snapshot restores the league, and the
   * centres are re-measured from it, so a `fromSnapshot` clone and the live
   * session agree by construction rather than by a copied field staying in sync.
   * Measuring is a single O(roster) pass, so it is cached — progression asks for
   * it once per player and would otherwise make the offseason quadratic.
   */
  /**
   * The league's own mean ticket price (S93).
   *
   * Derived state, never persisted, and cached on a revision built from the
   * prices themselves — a snapshot restores the clubs and the centre is
   * re-measured from them, so `fromSnapshot` and the live session agree by
   * construction rather than by a copied field staying in sync. The revision is
   * the price sum rather than a counter, so a trade of one club's pricing for
   * another's cannot alias to the same key.
   */
  ticketPriceCentre() {
    const revision = (this.league?.teams || []).reduce(
      (sum, team) => sum + (Number(team?.owner?.ticketPrice) || 0),
      0
    );
    if (this._ticketPriceCentreRevision === revision && this._ticketPriceCentre) {
      return this._ticketPriceCentre;
    }
    this._ticketPriceCentre = measureTicketPriceCentre(this.league);
    this._ticketPriceCentreRevision = revision;
    return this._ticketPriceCentre;
  }

  developmentEnvironmentCentres() {
    // S93 — the revision must notice a facility change *inside* a league year.
    // Before facilities could move, `year:players:teams` was a sufficient key.
    // Now that `investInFacility` and the AI investment round both write training
    // levels mid-offseason, a key blind to them would serve centres measured
    // against a league that no longer exists — reintroducing the miscentred term
    // S90 removed, from the cache rather than from the formula.
    const facilityRevision = (this.league?.teams || []).reduce(
      (sum, team) => sum + (Number(team?.owner?.facilities?.training) || 0),
      0
    );
    const revision = `${this.currentYear}:${this.league?.players?.length || 0}:${this.league?.teams?.length || 0}:${facilityRevision}`;
    if (this._developmentCentresRevision === revision && this._developmentCentres) {
      return this._developmentCentres;
    }
    this._developmentCentres = measureDevelopmentCentres(this.league, computeSchemeFit);
    this._developmentCentresRevision = revision;
    return this._developmentCentres;
  }

  buildPlayerDevelopmentContext(teamId, player) {
    const team = teamId ? teamById(this.league, teamId) : null;
    const roster = team ? teamPlayersAll(this.league, teamId) : [];
    return playerDevelopmentContext(team, roster, player, this.developmentEnvironmentCentres());
  }

  getOffseasonPipeline() {
    if (!this.league.offseasonPipeline || typeof this.league.offseasonPipeline !== "object") {
      this.league.offseasonPipeline = defaultOffseasonPipeline(this.currentYear, this.sportRules.calendar);
    }
    return this.league.offseasonPipeline;
  }

  resetOffseasonPipeline(year = this.currentYear) {
    this.league.offseasonPipeline = defaultOffseasonPipeline(year, this.sportRules.calendar);
    return this.league.offseasonPipeline;
  }

  registerFreeAgencyMove({ teamId, direction, playerId, value = 0 }) {
    if (!teamId || !direction) return;
    const move = {
      id: `FAM-${this.currentYear}-${this.currentWeek}-${this.league.freeAgencyMoves.length + 1}`,
      year: this.currentYear,
      week: this.currentWeek,
      teamId,
      direction,
      playerId,
      value: Math.max(0, Math.round(Number(value || 0)))
    };
    this.league.freeAgencyMoves.push(move);
    if (this.league.freeAgencyMoves.length > 4000) {
      this.league.freeAgencyMoves = this.league.freeAgencyMoves.slice(-4000);
    }
    if (!this.league.compFormulaLedger) this.league.compFormulaLedger = { losses: {}, gains: {} };
    if (!this.league.compFormulaLedger[direction]) this.league.compFormulaLedger[direction] = {};
    if (!Array.isArray(this.league.compFormulaLedger[direction][teamId])) {
      this.league.compFormulaLedger[direction][teamId] = [];
    }
    this.league.compFormulaLedger[direction][teamId].push(move);
  }

  seedCompLedgerForUpcomingOffseason() {
    if (!this.league.compFormulaLedger) this.league.compFormulaLedger = { losses: {}, gains: {} };
    this.league.compFormulaLedger.losses = {};
    this.league.compFormulaLedger.gains = {};
    for (const team of this.league.teams) {
      const potentialLosses = this.listExpiringContracts(team.id)
        // Rank by what the departure is worth before capping, so the formula
        // measures a club's biggest losses rather than its first eight rows.
        .slice()
        .sort((a, b) => compLossValue(b) - compLossValue(a) || String(a.id).localeCompare(String(b.id)))
        .slice(0, 8)
        .map((player) => ({
          id: `LOSS-${team.id}-${player.id}`,
          year: this.currentYear,
          week: this.currentWeek,
          teamId: team.id,
          direction: "losses",
          playerId: player.id,
          // `player.value || player.capHit / 120_000` read two fields that this
          // projection has never had — listExpiringContracts nests the deal
          // under `contract` — so every row was written NaN, `sum + (v || 0)`
          // laundered it to 0, and no compensatory pick had ever been awarded
          // in the game's history. Valuation is now source-derived. (S67)
          value: compLossValue(player)
        }));
      this.league.compFormulaLedger.losses[team.id] = potentialLosses;
      this.league.compFormulaLedger.gains[team.id] = [];
    }
  }

  generateCompensatoryPicks() {
    const settings = this.getLeagueSettings();
    if (!settings.enableCompPicks) return [];
    const draftYear = this.currentYear + 1;
    const existing = (this.league.compensatoryPicks || []).filter((pick) => pick.year === draftYear);
    if (existing.length) return existing;

    // Only players who actually left count as losses. Before S67 nothing ever
    // expired, so "potential losses" seeded at season end were the whole story;
    // now the ledger is reconciled against where the player finished the
    // offseason, which is what a compensatory formula is supposed to measure.
    const departed = (row) => {
      const player = this.getPlayerById(row.playerId, true);
      if (!player) return true; // retired or gone from the league entirely
      return player.teamId !== row.teamId;
    };
    const finiteValue = (row) => (Number.isFinite(Number(row?.value)) ? Number(row.value) : 0);

    const picks = [];
    for (const team of this.league.teams) {
      const losses = (this.league.compFormulaLedger?.losses?.[team.id] || []).filter(departed);
      const gains = this.league.compFormulaLedger?.gains?.[team.id] || [];
      const lossValue = losses.reduce((sum, row) => sum + finiteValue(row), 0);
      const gainValue = gains.reduce((sum, row) => sum + finiteValue(row), 0);
      const net = lossValue - gainValue;
      // Bands are on the S67 unified scale (cap hit / 120k + quality premium),
      // calibrated against the measured post-retention league distribution: a
      // single mid-tier starter walking is roughly 120-180 points, and the
      // qualifying floor keeps the award to clubs that genuinely lost more than
      // they replaced rather than to almost everyone.
      if (net < COMP_PICK_QUALIFYING_NET) continue;
      const rounds =
        net >= 850 ? [3, 4, 5, 6] : net >= 700 ? [3, 5] : net >= 550 ? [4] : net >= 450 ? [5] : [6];
      for (const round of rounds.slice(0, COMP_PICKS_PER_TEAM_MAX)) {
        picks.push({
          id: `COMP-${draftYear}-${team.id}-${round}-${picks.length + 1}`,
          year: draftYear,
          teamId: team.id,
          round,
          reason: `Net free-agency loss ${net} (${losses.length} out / ${gains.length} in)`
        });
      }
    }
    this.league.compensatoryPicks = [...(this.league.compensatoryPicks || []), ...picks].slice(-600);
    if (picks.length) {
      this.logNews(`Compensatory picks awarded for ${draftYear}`, { year: draftYear, count: picks.length });
      this.appendEvent("comp-picks", { year: draftYear, picks });
    }
    return picks;
  }

  getCompensatoryPicks({ year = null, teamId = null } = {}) {
    return (this.league.compensatoryPicks || [])
      .filter((pick) => (year == null ? true : pick.year === year))
      .filter((pick) => (!teamId ? true : pick.teamId === teamId))
      .sort((a, b) => a.year - b.year || a.round - b.round || a.teamId.localeCompare(b.teamId));
  }

  /**
   * Phase 1 of the offseason calendar: bodies leave.
   *
   * Ages every active player, credits accrued seasons, runs development, expires
   * contracts and resolves retirements. Idempotent per offseason year so a
   * pre-S67 snapshot resuming at `udfa` reconciles exactly once instead of
   * either double-aging the league or never aging it at all.
   */
  runRosterYearRollover() {
    // Medical/refusal preflight precedes even legacy pipeline initialization.
    if(this.league.offseasonPipeline?.rosterRolloverYear!==this.currentYear){
      advancePreRolloverMedicalCalendar(this.league,{completedYear:this.currentYear,preserveAdmittedRights:true,annualTransition:true});
      assertAnnualElevationInjuryContractTransition(this.league);
    }
    const pipeline = this.getOffseasonPipeline();
    if (pipeline.rosterRolloverYear === this.currentYear) {
      assertAnnualElevationInjuryContractTransition(this.league);
      const stages = this.sportRules.calendar.offseasonStages.map(stage => stage.id);
      const backstopIndex = stages.indexOf('udfa'), currentIndex = stages.indexOf(pipeline.stage);
      const backstopRecorded = (pipeline.history || []).some(row => row.stage === 'udfa' && (row.year == null || row.year === this.currentYear));
      const priorBoundary = backstopRecorded || (currentIndex > backstopIndex && backstopIndex >= 0) ? true
        : currentIndex >= 0 && currentIndex <= backstopIndex ? false : null;
      reconcileLegacyCapBoundary(this.league, this.currentYear, priorBoundary);
      openNextFinancialYear(this.league, this.currentYear);
      return { ok: true, alreadyRun: true, retired: 0, expired: 0 };
    }
    // Close prior-year cap funding before expirations or new market deals.
    // Roster repairs later in this offseason must never advance these balances.
    const priorMedicalRollover=this.league.teams.some(team=>this.league.capLedger?.[team.id]?.rolloverAppliedThroughYear>=this.currentYear);
    applyCapRollover(this.league, { completedYear: this.currentYear });
    openNextFinancialYear(this.league, this.currentYear);
    if(!priorMedicalRollover)startOffseasonMedicalCalendar(this.league,{completedYear:this.currentYear});
    settleCpuInjuryClaims(this.league,{controlledTeamId:this.controlledTeamId});
    resetReserveListsForYear(this.league, this.currentYear + 1);
    const settings = this.getLeagueSettings();
    const pendingExpiry = new Set(
      this.league.players
        .filter(
          (player) =>
            player.status === "active" &&
            player.teamId !== "FA" &&
            player.teamId !== "WAIVER" &&
            normalizeContract(player.contract).yearsRemaining <= 1
        )
        .map((player) => player.id)
    );
    const retiredBefore = this.league.retiredPlayers.length;

    expireContracts(this.league);
    // Pin the league's development centres before anyone ages. The tilt is
    // zero-sum against the league as it stood at the start of the offseason, so
    // every player must be measured against the same league — not against one
    // that shifts under him as the loop walks the roster.
    this.developmentEnvironmentCentres();
    const { progressed } = applyAgingProgressionAndRetirements(this.league, this.currentYear, this.rng, {
      winningRetention: settings.retirementWinningRetention !== false,
      developmentContext: (player, team) => this.buildPlayerDevelopmentContext(team?.id || player.teamId, player)
    });

    const retired = this.league.retiredPlayers.length - retiredBefore;
    const expired = this.league.players.filter(
      (player) => player.status === "active" && player.teamId === "FA" && pendingExpiry.has(player.id)
    ).length;

    // S108 — the club's annual development, recorded where the GM will read
    // it. Kept on the pipeline (small: two lists of five) so the dashboard and
    // the offseason surface see the same report after a reload.
    const development = buildOffseasonDevelopmentReport({
      progressed,
      teamId: this.controlledTeamId,
      year: this.currentYear
    });
    pipeline.developmentReport = development;
    this.league.developmentReport = development;
    pipeline.rosterRolloverYear = this.currentYear;
    this.statBook.reindexPlayers();
    this.rebuildLookupIndexes();
    this.appendEvent("offseason-roster-rollover", { year: this.currentYear, retired, expired });
    if (development.club.progressed > 0) {
      // The bell reads `newsLog`; the long-form feed reads `newsFeed`. Both.
      reportOffseasonDevelopment(this.league, development, { week: this.currentWeek });
      this.logNews(development.headline, {
        type: "development",
        teamId: this.controlledTeamId,
        year: this.currentYear,
        improved: development.club.improved,
        declined: development.club.declined,
        netOverall: development.club.netOverall,
        riser: development.risers[0] || null,
        faller: development.fallers[0] || null
      });
    }
    return { ok: true, alreadyRun: false, retired, expired, development };
  }

  /**
   * Retention window (S67) — rival clubs re-sign their own before the market.
   *
   * Without this every expiring contract in the league hit free agency, which is
   * both unrealistic (most NFL players re-sign with the incumbent) and quietly
   * destructive: 32 rosters churned wholesale every offseason, the free-agent
   * board became an undifferentiated 295-player pile, and the compensatory
   * formula saw every club as a catastrophic net loser.
   *
   * Interactive management excludes the controlled franchise. Deciding who to keep is
   * the GM's job, and `listExpiringContracts` plus the Re-sign action have
   * existed for that purpose since S8 — before S67 nothing was ever actually at
   * stake there, because no contract ran out. Explicit whole-season delegation
   * temporarily includes the club, subject to its challenge restrictions.
   */
  getCpuRosterSpendingPlan(teamId) {
    const financialYear = financialYearForLeague(this.league);
    const rookieOptions = this.league.capModel?.version === 'nfl-modern-cap-v1'
      ? { year: financialYear, creditedSeasons: 0 } : {};
    const quoteRng = { int: (_min, max) => max, float: min => min };
    const draftYear = this.currentYear + 1;
    const draft = this.league.pendingDraft;
    let slots;
    if (draft?.year === draftYear && draft.completed === true) slots = [];
    else if (draft?.year === draftYear && draft.currentPick > 1 && Array.isArray(draft.slots)) {
      // In a partially completed board, selected compensatory picks must not
      // reappear merely because their historical asset rows remain available.
      slots = draft.slots.slice(draft.currentPick - 1);
    } else slots = this.buildDraftOrder(draftYear).slots;
    const ownedPicks = slots.filter(slot => slot.teamId === teamId);
    const rookieReserve = ownedPicks.reduce((sum, slot) =>
      sum + rookieContract(slot.round, 99, quoteRng, rookieOptions).capHit, 0);
    const roster = getRosterCandidates(this.league, teamId);
    const activeCount = roster.filter(row => row.rosterSlot !== 'practice').length;
    const practiceCount = roster.length - activeCount;
    const activeVacancies = Math.max(0,
      ROSTER_STRUCTURE.activeLimit - activeCount - 1 - ownedPicks.length);
    const practiceVacancies = Math.max(0, ROSTER_STRUCTURE.practiceLimit - practiceCount);
    const depthReserve = activeVacancies * contractBaseMinimum(rookieOptions)
      + practiceVacancies * practiceSalaryForSeason(financialYear).minimum
        * this.sportRules.structure.regularSeasonWeeks;
    return { rookieReserve, depthReserve, reserved: rookieReserve + depthReserve };
  }

  runRetentionWindow() {
    const pipeline = this.getOffseasonPipeline();
    if (pipeline.retentionYear === this.currentYear) return { ok: true, alreadyRun: true, retained: 0 };

    const byFormerTeam = new Map();
    for (const player of this.league.players) {
      if (player.status !== "active" || player.teamId !== "FA") continue;
      const former = player.lastTeamId;
      if (!former || managementExclusions(this, { freeAgency: true }).includes(former)) continue;
      if (!byFormerTeam.has(former)) byFormerTeam.set(former, []);
      byFormerTeam.get(former).push(player);
    }

    let retained = 0;
    for (const teamId of [...byFormerTeam.keys()].sort()) {
      const team = teamById(this.league, teamId);
      if (!team) continue;
      const candidates = byFormerTeam
        .get(teamId)
        .sort((a, b) => (b.overall || 0) - (a.overall || 0) || String(a.id).localeCompare(String(b.id)));
      const strategy = team.strategyProfile || "balanced";
      for (const player of candidates) {
        // A contender keeps its veterans; a rebuild lets them walk and takes the
        // compensatory pick. Quality is the dominant term either way.
        const quality = clamp(((player.overall || 60) - 58) / 42, 0, 1);
        const strategyBias = strategy === "contender" ? 0.14 : strategy === "rebuild" ? -0.16 : 0;
        const ageDrag = (player.age || 27) >= 31 ? -0.18 : (player.age || 27) >= 29 ? -0.08 : 0;
        const chance = clamp(0.34 + quality * 0.48 + strategyBias + ageDrag, 0.05, 0.92);
        if (!this.rng.chance(chance)) continue;
        const contract = buildContract({
          overall: player.overall,
          years: this.rng.int(2, 4),
          minSalary: CONTRACT_RULES.minSalary,
          ...contractMarketOptions(this.league, player),
          rng: this.rng
        });
        // Re-signing must leave enough room to pay the incoming draft class
        // and fill remaining roster vacancies. This is a spending plan, not an
        // extra ledger charge; actual contracts remain the only commitments.
        if (this.getTeamCapSummary(teamId).capSpace < contract.capHit + this.getCpuRosterSpendingPlan(teamId).reserved) continue;
        player.teamId = teamId;
        player.contract = contract;
        player.rosterSlot = "active";
        recordPermanentElevationActivation(player,{teamId,year:financialYearForLeague(this.league)});
        retained += 1;
        this.logTransaction({
          type: "re-sign",
          teamId,
          playerId: player.id,
          playerName: player.name,
          details: { years: contract.yearsRemaining, salary: contract.salary, capHit: contract.capHit, retention: true }
        });
      }
    }

    pipeline.retentionYear = this.currentYear;
    this.statBook.reindexPlayers();
    this.rebuildLookupIndexes();
    this.appendEvent("offseason-retention", { year: this.currentYear, retained });
    return { ok: true, alreadyRun: false, retained };
  }

  countPremiumFreeAgents() {
    return this.league.players.filter(
      (player) =>
        player.status === "active" && player.teamId === "FA" && (player.overall || 0) >= PREMIUM_FA_OVERALL
    ).length;
  }

  isFreeAgencyWindowOpen() {
    const pipeline = this.league.offseasonPipeline;
    if (!pipeline || pipeline.completed) return false;
    if (pipeline.stage !== "free-agency") return false;
    return pipeline.freeAgency?.closed !== true;
  }

  getFreeAgencyWindow() {
    const pipeline = this.getOffseasonPipeline();
    const state = pipeline.freeAgency?.year === this.currentYear ? pipeline.freeAgency : null;
    return {
      open: this.isFreeAgencyWindowOpen(),
      year: this.currentYear,
      wave: state?.wave || 0,
      totalWaves: FREE_AGENCY_WAVES,
      signed: state?.signed || 0,
      closed: state?.closed === true,
      premiumAvailable: this.countPremiumFreeAgents(),
      poolSize: this.league.players.filter((player) => player.status === "active" && player.teamId === "FA").length
    };
  }

  /**
   * Phase 2 of the offseason calendar: the market the class actually reaches.
   *
   * Runs one bidding wave per call. Rival front offices submit archetype-shaped
   * competing offers through the same seam the GM bids through, and the market
   * resolves with the S62 outbid receipts. Before S67 this machinery existed and
   * could never fire in an offseason, because it was invoked one line before the
   * call that created the free agents it filters for.
   */
  runFreeAgencyWindow() {
    const pipeline = this.getOffseasonPipeline();
    if (pipeline.freeAgency?.year !== this.currentYear) {
      pipeline.freeAgency = { year: this.currentYear, wave: 0, signed: 0, closed: false };
    }
    const state = pipeline.freeAgency;
    if (state.closed) {
      return { ...state, ok: true, alreadyRun: true, message: "Free agency is closed." };
    }

    const before = this.countPremiumFreeAgents();
    if (state.wave === 0 && before > 0) {
      reportMilestone(this.league, {
        type: "free-agency-open",
        year: this.currentYear,
        teamIds: this.controlledTeamId ? [this.controlledTeamId] : [],
        headline: `Free agency is open — ${before} premium free agents available`,
        detail: `${FREE_AGENCY_WAVES} bidding waves. Rival clubs are submitting offers on the same names; submit yours before each wave resolves.`
      });
    }
    this.league.freeAgencyMarket.stage = state.wave === 0 ? "legal-tampering" : "open-market";
    // A real class needs a real board: 40 headline names per wave, up to 60
    // competing offers. The in-season weekly call keeps its tight defaults.
    this.submitCpuFreeAgencyOffers({ maxOffers: 60, poolSize: 40 });
    const resolved = this.processFreeAgencyMarket();
    state.wave += 1;
    state.signed += resolved.signed || 0;

    const remaining = this.countPremiumFreeAgents();
    // The window closes when the waves are spent or the premium board is bare.
    // A wave that moves nobody with names still on the board is not a reason to
    // close — the GM may simply not have bid yet.
    state.closed = state.wave >= FREE_AGENCY_WAVES || remaining === 0;
    if (state.closed) this.league.freeAgencyMarket.stage = "open-market";

    this.appendEvent("free-agency-wave", {
      year: this.currentYear,
      wave: state.wave,
      signed: resolved.signed || 0,
      premiumBefore: before,
      premiumAfter: remaining
    });

    return {
      ...state,
      ok: true,
      alreadyRun: false,
      waveSigned: resolved.signed || 0,
      premiumAvailable: remaining,
      message: state.closed
        ? `Free agency closed after ${state.wave} wave${state.wave === 1 ? "" : "s"} — ${state.signed} signing${state.signed === 1 ? "" : "s"} league-wide.`
        : `Free agency wave ${state.wave} of ${FREE_AGENCY_WAVES} resolved — ${resolved.signed || 0} signed, ${remaining} premium free agents still on the board.`
    };
  }

  /**
   * Phase 3 of the offseason calendar: keep the league legal, and only that.
   *
   * Outside explicit whole-season delegation the controlled franchise is
   * excluded by construction — the S63 authority
   * boundary guards the command seam, and this engine is not a command, so the
   * exclusion has to be explicit here or the offseason writes a roster the GM
   * owns. What the backstop does for CPU clubs is logged; what it declines to do
   * for the GM comes back as an actionable shortfall receipt.
   */
  runRosterLegalityBackstop() {
    const signingsByTeam = new Map();
    const releasesByTeam = [];
    const backstop = runFreeAgencyBackstop(this.league, this.currentYear, this.rng, {
      excludeTeamIds: managementExclusions(this, { freeAgency: true }),
      onRelease: ({ teamId, player, deadMoney, reason }) => {
        this.registerFreeAgencyMove({ teamId, direction: 'losses', playerId: player.id,
          value: compGainValue({ salary: player.contract?.salary || 0, overall: player.overall }) });
        releasesByTeam.push({ teamId, playerId: player.id, player: player.name, overall: player.overall, deadMoney, reason });
      },
      onSigning: ({ teamId, player, contract, emergency }) => {
        // A replacement signed off the street is still a free-agency gain. Not
        // crediting it made every club look like a catastrophic net loser to
        // the compensatory formula.
        if (!emergency) {
          this.registerFreeAgencyMove({
            teamId,
            direction: "gains",
            playerId: player.id,
            value: compGainValue({ salary: contract?.salary || 0, overall: player.overall })
          });
        }
        if (!signingsByTeam.has(teamId)) signingsByTeam.set(teamId, []);
        signingsByTeam.get(teamId).push({
          playerId: player.id,
          player: player.name,
          pos: player.position,
          overall: player.overall,
          capHit: contract?.capHit || 0,
          emergency: emergency === true
        });
      }
    });

    // Roster and cap legality, on the same authority boundary as the backstop
    // above: CPU clubs are trimmed to the declared roster structure and back
    // under their cap. Outside whole-season delegation the controlled franchise
    // is never touched, so an
    // over-cap GM keeps their roster, their cap alerts and their own decision.
    const compliance = enforceRosterAndCapCompliance(this.league, {
      excludeTeamIds: managementExclusions(this),
      onRelease: ({ teamId, player, deadMoney, reason }) => {
        this.registerFreeAgencyMove({
          teamId,
          direction: "losses",
          playerId: player.id,
          value: compGainValue({ salary: player.contract?.salary || 0, overall: player.overall })
        });
        releasesByTeam.push({ teamId, playerId: player.id, player: player.name, overall: player.overall, deadMoney, reason });
      }
    });

    normalizeRosterSlots(this.league, { excludeTeamIds: managementExclusions(this) });
    const practice = replenishCpuPracticeSquads(this.league, {
      excludeTeamIds: managementExclusions(this, { freeAgency: true }),
      onSigning: ({ teamId, player, contract }) => {
        // Weekly practice contracts do not enter the active free-agent
        // compensatory ledger. Preserve their distinct payroll receipt.
        if (!signingsByTeam.has(teamId)) signingsByTeam.set(teamId, []);
        signingsByTeam.get(teamId).push({ playerId: player.id, player: player.name,
          pos: player.position, overall: player.overall, capHit: contract.capHit,
          weeklySalary: contract.weeklySalary, eligibilityGroup: contract.eligibilityGroup,
          rosterSlot: 'practice', emergency: false });
      }
    });
    recalculateAllTeamRatings(this.league);
    this.statBook.reindexPlayers();
    this.rebuildLookupIndexes();

    // One row per club rather than one per body: 200+ individual entries would
    // evict the meaningful history from a 5,000-entry log inside 25 seasons,
    // and the truth being recorded is "this club filled these holes".
    let total = 0;
    for (const [teamId, signings] of [...signingsByTeam.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      total += signings.length;
      this.logTransaction({
        type: "roster-legality-signings",
        teamId,
        details: {
          count: signings.length,
          emergency: signings.filter((row) => row.emergency).length,
          players: signings
        }
      });
    }
    if (total) {
      this.logNews(`${total} depth signings closed out roster legality across the league`, {
        year: this.currentYear,
        clubs: signingsByTeam.size
      });
    }

    // Cuts are transactions too. Rolling them up one row per club keeps the same
    // log-eviction discipline as the signings above while making league-wide
    // releases visible instead of players silently disappearing off rosters.
    if (releasesByTeam.length) {
      const byTeam = new Map();
      for (const row of releasesByTeam) {
        if (!byTeam.has(row.teamId)) byTeam.set(row.teamId, []);
        byTeam.get(row.teamId).push(row);
      }
      for (const [teamId, rows] of [...byTeam.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
        this.logTransaction({
          type: "cap-compliance-releases",
          teamId,
          details: {
            count: rows.length,
            capCuts: rows.filter((row) => row.reason === "cap").length,
            rosterCuts: rows.filter((row) => row.reason === "roster-limit").length,
            depthFundingCuts: rows.filter((row) => row.reason === 'minimum-depth-funding').length,
            deadMoney: rows.reduce((sum, row) => sum + Number(row.deadMoney || 0), 0),
            players: rows
          }
        });
      }
      this.logNews(`${releasesByTeam.length} players released league-wide to meet roster depth and cap requirements`, {
        year: this.currentYear,
        clubs: byTeam.size
      });
    }
    if (compliance.stillOverCap.length) {
      // Honest reporting rather than a silent pass: a club that could not reach
      // legality without cutting below a fieldable roster stays visible.
      this.league.capComplianceUnresolved = [...compliance.stillOverCap];
    } else {
      this.league.capComplianceUnresolved = [];
    }

    const depthShortfalls = rosterDepthShortfalls(this.league);
    const ownShortfall = depthShortfalls.find((row) => row.teamId === this.controlledTeamId) || null;
    if (ownShortfall) {
      const summary = ownShortfall.positions
        .map((row) => `${row.missing}× ${row.position}`)
        .join(", ");
      reportMilestone(this.league, {
        type: "roster-shortfall",
        year: this.currentYear,
        teamIds: [this.controlledTeamId],
        headline: `Your roster is short: ${summary}`,
        detail:
          wholeSeasonManagementDepth.get(this) > 0
            ? "Delegated management could not fill these holes within available players, funding and challenge rules. Review the roster before camp breaks."
            : "The league's depth backstop does not sign for your franchise. Fill these holes from free agency, the waiver wire, or the draft before camp breaks."
      });
    }
    this.league.rosterShortfall = ownShortfall;
    this.league.rosterDepthShortfalls = depthShortfalls;
    const cpuShortfalls = depthShortfalls.filter(row => row.teamId !== this.controlledTeamId);
    const unresolvedCap = compliance.stillOverCap.length;

    return {
      ok: true,
      signings: total,
      clubs: signingsByTeam.size,
      shortfall: ownShortfall,
      depthShortfalls,
      unresolvedCapClubs: unresolvedCap,
      remainingFreeAgents: this.league.players.filter(player => player.status === 'active' && player.teamId === 'FA').length,
      practiceSignings: practice.signings.length,
      practiceShortfalls: practice.shortfalls,
      message: ownShortfall
        ? `Depth pass completed (${total} signings). Your roster remains below depth targets by ${ownShortfall.positions.reduce((sum, row) => sum + row.missing, 0)} spot(s); ${cpuShortfalls.length} other clubs have depth shortfalls; ${unresolvedCap} clubs remain over cap.`
        : `Depth pass completed (${total} signings). ${cpuShortfalls.length} clubs remain below depth targets; ${unresolvedCap} clubs remain over cap.`
    };
  }

  /**
   * Hold every CPU club to the declared roster and cap limits against the league
   * as it actually stands right now.
   *
   * S91 — the final act of the offseason, run from `camp-cuts` after the draft,
   * UDFA and AI maintenance have all added contracts. The earlier pass in the
   * free-agency stage examines a league that the rest of the offseason then
   * changes underneath it; this one examines the league that comes to rest.
   *
   * Same interactive authority boundary as every other automated roster move:
   * outside whole-season delegation the controlled franchise is never touched,
   * so an over-cap GM keeps their roster, their cap
   * alerts and their own decision. `capComplianceUnresolved` is refreshed from
   * this pass rather than the earlier one, because a club that is genuinely
   * trapped is trapped against the final roster, not an intermediate one.
   */
  enforceLeagueLegality() {
    const releases = [];
    const compliance = enforceRosterAndCapCompliance(this.league, {
      excludeTeamIds: managementExclusions(this),
      onRelease: ({ teamId, player, deadMoney, reason }) => {
        releases.push({ teamId, playerId: player.id, name: player.name, pos: player.position, deadMoney, reason });
        this.registerFreeAgencyMove({
          teamId,
          direction: "losses",
          player,
          capHit: player.contract?.capHit || 0
        });
      }
    });
    normalizeRosterSlots(this.league, { excludeTeamIds: managementExclusions(this) });

    if (releases.length) {
      const byTeam = new Map();
      for (const row of releases) {
        if (!byTeam.has(row.teamId)) byTeam.set(row.teamId, []);
        byTeam.get(row.teamId).push(row);
      }
      for (const [teamId, rows] of [...byTeam.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
        this.logTransaction({
          type: "camp-cut-releases",
          teamId,
          details: {
            count: rows.length,
            capCuts: rows.filter((row) => row.reason === "cap").length,
            rosterCuts: rows.filter((row) => row.reason === "roster-limit").length,
            deadMoney: rows.reduce((sum, row) => sum + Number(row.deadMoney || 0), 0),
            players: rows
          }
        });
      }
      this.logNews(`${releases.length} players released at camp cuts to meet roster and cap limits`, {
        year: this.currentYear,
        clubs: byTeam.size
      });
    }

    this.league.capComplianceUnresolved = [...compliance.stillOverCap];
    this.statBook.reindexPlayers();
    this.rebuildLookupIndexes();
    return { released: releases.length, stillOverCap: compliance.stillOverCap };
  }

  advanceOffseasonPipeline() {
    const pipeline = this.getOffseasonPipeline();
    if (pipeline.completed) return { ...pipeline, message: "Offseason pipeline complete." };
    const calendar = this.sportRules.calendar;
    const stage = pipeline.stage;
    // Each stage handler reports only its message; the stage that follows is
    // the calendar's, so the order lives in one declaration (calendar.js).
    const next = (outcome) => {
      advanceOffseasonMedicalCalendar(this.league,{completedYear:this.currentYear,stage});
      const value = { nextStage: nextOffseasonStageId(calendar, stage), ...outcome };
      pipeline.history.push({ stage, week: this.currentWeek, year: this.currentYear, result: value });
      pipeline.stage = value.nextStage;
      if (pipeline.stage === terminalOffseasonStageId(calendar)) pipeline.completed = true;
      return { ...pipeline, message: value.message };
    };

    const declared = offseasonStage(calendar, stage);
    // Refuse malformed/closed interval authority before the stage mutates
    // market, draft or roster state. Waiting stages do not commit this preview.
    if(declared&&!declared.terminal&&this.league.offseasonMedicalCalendar?.some(row=>row.sourceYear===this.currentYear)){
      advanceOffseasonMedicalCalendar(structuredClone(this.league),{completedYear:this.currentYear,stage});
    }
    if (declared && !declared.terminal) return this[declared.handler](pipeline, next);
    // The terminal stage, or a stage this calendar does not declare (a legacy save).
    pipeline.completed = true;
    pipeline.stage = terminalOffseasonStageId(calendar);
    return { ...pipeline, message: "Offseason pipeline complete." };
  }

  runOffseasonRetirementsStage(pipeline, next) {
    if(pipeline.rosterRolloverYear!==this.currentYear)advancePreRolloverMedicalCalendar(this.league,{completedYear:this.currentYear,preserveAdmittedRights:true,annualTransition:true});
    this.processStaffLifecycle();
    const rollover = this.runRosterYearRollover();
    const retention = this.runRetentionWindow();
    this.logNews(`Retirement processing complete for ${this.currentYear}`, {
      year: this.currentYear,
      retired: rollover.retired,
      expired: rollover.expired,
      retained: retention.retained
    });
    const developmentLine = rollover.development?.summaryLine ? ` ${rollover.development.summaryLine}` : "";
    return next({
      message: `${rollover.retired} retired, ${rollover.expired} contracts expired, ${retention.retained} re-signed by their own club.${developmentLine}`
    });
  }

  runOffseasonCoachingCarouselStage(pipeline, next) {
    this.processStaffLifecycle();
    // S93 — the offseason's front-office stage is also where rival ownership
    // commits capital. Measured across a live decade before this existed, the
    // league-wide facility standard deviation was 5.66 at seasons 0, 3, 6 and
    // 10 — identical to the last digit. Nothing but the player's Settings tab
    // had ever written a facility. The controlled club is excluded: the
    // player's capital is the player's decision.
    const facilityRound = runFacilityInvestmentRound({
      league: this.league,
      year: this.currentYear,
      controlledTeamId: this.controlledTeamId
    });
    if (facilityRound.investments.length || facilityRound.upkeep.length || facilityRound.distributions.length) {
      this._developmentCentresRevision = null;
      const capitalReturned = facilityRound.distributions.reduce(
        (sum, entry) => sum + (Number(entry.returned) || 0),
        0
      );
      this.logNews(
        `${facilityRound.investments.length} clubs committed facility capital for ${this.currentYear}` +
          (facilityRound.upkeep.length ? `; ${facilityRound.upkeep.length} let a wing slip on deferred maintenance` : "") +
          (facilityRound.distributions.length
            ? `; ownership returned ${(capitalReturned / 1_000_000).toFixed(1)}M above operating envelopes`
            : ""),
        {
          year: this.currentYear,
          investments: facilityRound.investments.length,
          degraded: facilityRound.upkeep.length,
          distributions: facilityRound.distributions.length,
          capitalReturned
        }
      );
    }
    return next({
      message:
        `Coaching carousel resolved. ${facilityRound.investments.length} clubs broke ground on facilities` +
        (facilityRound.upkeep.length ? `, ${facilityRound.upkeep.length} deferred maintenance.` : ".")
    });
  }

  runOffseasonCombineStage(pipeline, next) {
    if (!this.league.pendingDraft) this.prepareDraft();
    for (const prospect of this.league.pendingDraft.available) {
      // Position-weighted combine grade (S29) — a corner's 40 time and a
      // guard's bench press are not interchangeable signals.
      prospect.scouting.combineGrade = computeCombineGrade(prospect);
    }
    this.logNews(`Scouting Combine wrapped for class ${this.league.pendingDraft.year}`, { year: this.league.pendingDraft.year });
    return next({ message: "Combine metrics applied to draft class." });
  }

  runOffseasonProDaysStage(pipeline, next) {
    const controlledState = this.controlledTeamId
      ? this.ensureScoutingTeamState(this.controlledTeamId)
      : null;
    // S133: the pro day now reads the athlete. A prospect who tested above
    // this class's median combine grade earns a point, one below it loses one;
    // the centre is this class, measured here, never a constant.
    const classGrades = (this.league.pendingDraft?.available || [])
      .map((prospect) => Number(prospect.scouting?.combineGrade))
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const medianGrade = classGrades.length ? classGrades[Math.floor(classGrades.length / 2)] : null;
    for (const prospect of this.league.pendingDraft?.available || []) {
      // Public baseline: the flat pro-day noise (one draw per prospect, as
      // before) plus the workout signal above.
      const grade = Number(prospect.scouting?.combineGrade);
      const workoutSignal = medianGrade === null || !Number.isFinite(grade) ? 0 : clamp(Math.round((grade - medianGrade) / 12), -1, 1);
      const bump = this.rng.int(-1, 3) + workoutSignal;
      prospect.scouting.proDayBoost = (prospect.scouting.proDayBoost || 0) + bump;
      prospect.scouting.scoutedOverall = clamp((prospect.scouting.scoutedOverall || prospect.overall) + bump, 45, 99);

      // Investment payoff (S29 audit fix): the controlled team's own private
      // evaluation converges toward true overall proportional to points spent —
      // pro days are the scouting department's last data point before the draft,
      // so heavy investment should sharply reduce remaining uncertainty.
      if (controlledState) {
        const spent = Number(controlledState.effort[prospect.id] || 0);
        if (spent > 0) {
          const priorEval = controlledState.evaluations[prospect.id] ?? prospect.scouting.scoutedOverall;
          const convergence = clamp(spent / 90, 0.15, 0.85);
          const noiseRange = Math.max(0, 2 - Math.round(convergence * 4));
          const proDayNoise = noiseRange ? this.rng.int(-noiseRange, noiseRange) : 0;
          const converged = Math.round(priorEval + (prospect.overall - priorEval) * convergence) + proDayNoise;
          controlledState.evaluations[prospect.id] = clamp(converged, 45, 99);
        }
      }
    }
    return next({ message: "Pro day updates merged." });
  }

  runOffseasonFreeAgencyStage(pipeline, next) {
    const market = this.runFreeAgencyWindow();
    if (!market.closed) {
      // Hold the stage between waves so the GM can actually bid. Each call
      // advances the wave counter, so this pauses without ever deadlocking.
      return {
        ...pipeline,
        userActionRequired: true,
        blockingReason: "free-agency-open",
        freeAgency: this.getFreeAgencyWindow(),
        message: market.message
      };
    }
    // S137: rival clubs deal from the depth free agency just created, before
    // the draft board is built. Player-for-player only, so no pick moves.
    const offseasonSwaps = runCpuOffseasonTradeMarket(this);
    if (offseasonSwaps.length) {
      this.logNews(`${offseasonSwaps.length} trade${offseasonSwaps.length === 1 ? "" : "s"} between rival clubs closed out free agency`, {
        kind: "cpu-trade-market-offseason-summary", year: this.currentYear, trades: offseasonSwaps.length
      });
    }
    // The formula can only be resolved once the market has closed, and the
    // awards have to exist before the board is built or they are decoration.
    const comp = this.generateCompensatoryPicks();
    // Rebuild the board here, at the close of the market, rather than on
    // entry to the draft: the awards have to be selections, and any pick
    // traded during the offseason has to be honoured, but once the draft
    // stage owns the board nothing may re-sort it underneath the clock.
    // Legacy/direct offseason entry can bypass awards preparation. Open the
    // existing scouted class when the calendar hands ownership to the draft.
    this.prepareDraft();
    return next({
      message: comp.length
        ? `${market.message} ${comp.length} compensatory pick${comp.length === 1 ? "" : "s"} awarded.`
        : market.message
    });
  }

  runOffseasonDraftStage(pipeline, next) {
    if (this.league.pendingDraft && !this.league.pendingDraft.completed) {
      this.runCpuDraft({ untilUserPick: true });
    }
    const authority = this.getDraftAuthority();
    if (authority?.controlledTeamOnClock) {
      return {
        ...pipeline,
        userActionRequired: true,
        blockingReason: "controlled-team-on-clock",
        draft: authority,
        message: `${authority.teamOnClock} is on the clock. Make the pick or explicitly delegate with Finish Draft.`
      };
    }
    if (!authority?.completed) {
      return {
        ...pipeline,
        userActionRequired: true,
        blockingReason: "draft-action-required",
        draft: authority,
        message: "Draft progress paused before an unresolved user action."
      };
    }
    return next({ message: "Draft complete." });
  }

  runOffseasonUdfaStage(pipeline, next) {
    // Legacy-save safety: a snapshot written before S67 can resume at `udfa`
    // having never passed the new `retirements`/`free-agency` stages, so both
    // are idempotently reconciled here rather than silently skipped.
    this.runRosterYearRollover();
    this.runRetentionWindow();
    this.runFreeAgencyWindow();
    const undrafted = admitUndraftedFreeAgents(this.league, this.league.pendingDraft,
      { year: financialYearForLeague(this.league) });
    if (undrafted.admitted.length) {
      this.logTransaction({ type: 'undrafted-free-agent-admission', teamId: null,
        details: { year: undrafted.year, count: undrafted.admitted.length,
          playerIds: undrafted.admitted.map(player=>player.id) } });
    }
    const backstop = this.runRosterLegalityBackstop();
    return next({
      message: backstop.message
    });
  }

  runOffseasonCampCutsStage(pipeline, next) {
    this.runAiTeamMaintenance();
    this.refreshChemistryAndSchemeFit();
    // Apply veteran mentorship development bonuses
    applyMentorshipBonuses(this.league, this.currentYear);
    // S91 — camp cuts must actually cut.
    //
    // The offseason's only compliance pass ran back in the `free-agency`
    // stage, and `draft` and `udfa` then add a full rookie class of contracts
    // after it, with `runAiTeamMaintenance` above free to sign more. So the
    // league came to rest with clubs the authority had never been given a
    // chance to examine: measured at seed 20260817, IND finished the 2028
    // offseason $3.3M over the cap with 68 players — fifteen clear of the
    // 53-man floor — and a single release put it back under. It was never
    // trapped; enforcement had simply already happened.
    //
    // This is the S89 defect shape one seam later. S89 recorded that a limit
    // enforced only at the moment of addition is not enforcement; this is its
    // mirror, a limit enforced only *before* the additions. The stage named
    // for the moment a real club cuts to the roster limit is the right place
    // to hold that limit, so it now does.
    this.enforceLeagueLegality();
    // Maintenance can stop at an unaffordable market leader, and camp cuts
    // can free room after the earlier UDFA depth pass. Fill the final funded
    // minimums on the actual camp boundary, after cuts, while retaining the
    // controlled GM's authority. The shared receipt reports any open holes.
    const finalDepth = this.runRosterLegalityBackstop();
    return next({ message: `Training camp cuts complete. ${finalDepth.message}` });
  }

  getLeagueAnalytics({ year = this.currentYear, teamId = null } = {}) {
    const teams = this.statBook.getTeamSeasonTable({ year }).filter((row) => (teamId ? row.team === teamId : true));
    const passingRows = this.statBook.getPlayerSeasonTable("passing", { year });
    const rushingRows = this.statBook.getPlayerSeasonTable("rushing", { year });
    const defenseRows = this.statBook.getPlayerSeasonTable("defense", { year });
    const totalPassAttempts = passingRows.reduce((sum, row) => sum + (row.att || 0), 0);
    const totalSacks = passingRows.reduce((sum, row) => sum + (row.sacks || 0), 0);
    const totalInts = passingRows.reduce((sum, row) => sum + (row.int || 0), 0);
    const totalRushAttempts = rushingRows.reduce((sum, row) => sum + (row.att || 0), 0);
    const totalRushYards = rushingRows.reduce((sum, row) => sum + (row.yds || 0), 0);
    const ownerSlice = this.league.teams
      .filter((team) => (teamId ? team.id === teamId : true))
      .map((team) => team.owner)
      .filter(Boolean);

    return {
      year,
      teamId: teamId || null,
      teamAverages: {
        pointsPerGame: teams.length ? Number((teams.reduce((sum, row) => sum + row.pf / 17, 0) / teams.length).toFixed(2)) : 0,
        pointsAllowedPerGame: teams.length ? Number((teams.reduce((sum, row) => sum + row.pa / 17, 0) / teams.length).toFixed(2)) : 0,
        yardsPerGame: teams.length
          ? Number(
              (
                teams.reduce((sum, row) => sum + ((row.yardsFor || row.yards || row.yds || 0) / 17 || 0), 0) /
                teams.length
              ).toFixed(2)
            )
          : 0
      },
      efficiency: {
        sackRate: Number((totalPassAttempts ? totalSacks / (totalPassAttempts + totalSacks) : 0).toFixed(4)),
        interceptionRate: Number((totalPassAttempts ? totalInts / totalPassAttempts : 0).toFixed(4)),
        rushYardsPerAttempt: Number((totalRushAttempts ? totalRushYards / totalRushAttempts : 0).toFixed(3))
      },
      ownerEconomy: {
        avgTicketPrice: ownerSlice.length
          ? Number((ownerSlice.reduce((sum, owner) => sum + (owner.ticketPrice || 0), 0) / ownerSlice.length).toFixed(2))
          : 0,
        avgFanInterest: ownerSlice.length
          ? Number((ownerSlice.reduce((sum, owner) => sum + (owner.fanInterest || 0), 0) / ownerSlice.length).toFixed(2))
          : 0
      },
      defensivePlaymakers: defenseRows
        .slice()
        .sort((a, b) => (b.sacks || 0) + (b.int || 0) * 1.4 - ((a.sacks || 0) + (a.int || 0) * 1.4))
        .slice(0, 10)
    };
  }

  getWarehouseSnapshot({ year = this.currentYear, teamId = null } = {}) {
    return this.statBook.getWarehouseSnapshot({ year, teamId });
  }

  runAutoCalibrationJob({ year = this.currentYear, samples = 20, label = "auto" } = {}) {
    const report = this.getQaReport(year);
    const drift = report
      ? Object.fromEntries(
          Object.entries(report.comparisons || {}).map(([metric, row]) => [metric, row.drift])
        )
      : {};
    const recommendation = {
      passing: drift.passingYardsPerAttempt > 0 ? -0.04 : 0.04,
      rushing: drift.rushYardsPerAttempt > 0 ? -0.03 : 0.03,
      pressure: drift.sackRate > 0 ? 0.02 : -0.02,
      turnover: drift.interceptionRate > 0 ? -0.01 : 0.01
    };
    const job = {
      id: `CAL-${this.currentYear}-${this.currentWeek}-${this.league.calibrationJobs.length + 1}`,
      year,
      samples: normalizeCount(samples, 1, 500, 20),
      label,
      eraProfile: this.getEraProfile().key,
      report,
      recommendation,
      createdAt: Date.now()
    };
    this.league.calibrationJobs.push(job);
    if (this.league.calibrationJobs.length > 200) this.league.calibrationJobs = this.league.calibrationJobs.slice(-200);
    this.appendEvent("calibration-job", job);
    return job;
  }

  listCalibrationJobs(limit = 40) {
    return (this.league.calibrationJobs || []).slice().reverse().slice(0, normalizeCount(limit, 1, 200, 40));
  }

  getStaff(teamId = this.controlledTeamId) {
    const team = teamById(this.league, teamId);
    if (!team) return null;
    const roster = teamPlayersAll(this.league, teamId);
    return {
      teamId,
      teamName: team.name,
      strategyProfile: team.strategyProfile || "balanced",
      schemeIdentity: team.schemeIdentity || schemeIdentityLabel(team),
      cultureProfile: team.cultureProfile || cultureIdentity(team, roster),
      weeklyPlan: team.weeklyPlan || this.buildWeeklyPlan(teamId),
      staff: team.staff || null,
      coaching: team.coaching || null
    };
  }

  updateStaff({ teamId, role, name, playcalling, development, discipline, yearsRemaining }) {
    const team = teamById(this.league, teamId);
    if (!team) return { ok: false, error: "Invalid team." };
    if (!team.staff) team.staff = buildStaffProfile(this.rng, team.staff, { nameSeedKey: staffSeedKey(this.league, team.id) });
    if (!STAFF_ROLE_KEYS.includes(role)) {
      return { ok: false, error: "Invalid staff role." };
    }
    const current = team.staff[role];

    // S63 — coaching ability is no longer typed in.
    //
    // This endpoint used to accept `playcalling` / `development` / `discipline`
    // and write them straight into the simulation, clamped 40–99. That made the
    // Coaching Staff panel a god-mode surface: three number boxes, free, any
    // value. Ability now comes only from hiring a real candidate through
    // `/api/coaching-market`, which is priced against the owner's staff budget.
    // Renaming a staffer stays open — it is cosmetic and players like it.
    const attemptedRatingChange = [
      [playcalling, current.playcalling],
      [development, current.development],
      [discipline, current.discipline],
      [yearsRemaining, current.yearsRemaining]
    ].some(([next, existing]) => next != null && Math.round(Number(next)) !== Math.round(Number(existing)));

    if (attemptedRatingChange) {
      return {
        ok: false,
        error: "Coaching ability is set by who you hire, not by hand. Use the coaching market to change this role.",
        reasonCode: "staff-ratings-readonly"
      };
    }

    team.staff[role] = {
      ...current,
      name: name || current.name
    };
    // The coaching tree owns head-coach names (see syncHeadCoachIdentity), so a
    // rename that only touched the staff sheet was reverted on the next build.
    if (role === "headCoach") this.syncHeadCoachIdentity(team);
    applyStaffToCoaching(team);
    team.schemeIdentity = schemeIdentityLabel(team);
    team.cultureProfile = cultureIdentity(team, teamPlayersAll(this.league, teamId));
    this.logTransaction({
      type: "staff-update",
      teamId,
      details: { role, name: team.staff[role].name }
    });
    this.logNews(`${team.id} updated ${role}`, { teamId, role, name: team.staff[role].name });
    return { ok: true, team: this.getStaff(teamId) };
  }

  getOwnerState(teamId = this.controlledTeamId) {
    const team = teamById(this.league, teamId);
    if (!team) return null;
    if (!team.owner) team.owner = buildOwnerProfile(this.rng);
    const roster = teamPlayersAll(this.league, teamId);
    team.owner.expectation = buildOwnerExpectation(team, roster, this.league.transactionLog || [], {
      currentWeek: this.currentWeek
    });
    return {
      teamId,
      owner: team.owner,
      chemistry: team.chemistry || 70,
      cultureProfile: team.cultureProfile || cultureIdentity(team, roster),
      schemeIdentity: team.schemeIdentity || schemeIdentityLabel(team),
      weeklyPlan: team.weeklyPlan || this.buildWeeklyPlan(teamId),
      // S93 — the panel that used to let the player type a facility level now
      // shows what one costs, and what the gate price is actually worth.
      facilitiesMarket: this.getFacilitiesMarket(teamId),
      ticketPricing: this.ticketPricingOutlook(teamId)
    };
  }

  /**
   * What the club's gate price is worth against the league it plays in (S93).
   *
   * Reports the measured league centre, this club's demand factor, and the
   * revenue-maximising price implied by the profile — so the player can see that
   * the maximum legal price is not the best price, which is the entire point of
   * giving the dial a demand curve.
   */
  ticketPricingOutlook(teamId = this.controlledTeamId) {
    const team = teamById(this.league, teamId);
    if (!team?.owner) return null;
    const centre = this.ticketPriceCentre();
    const price = Number(team.owner.ticketPrice) || 120;
    const optimal = optimalTicketPrice(centre);
    return {
      price,
      leagueCentre: Number(centre.price.toFixed(2)),
      centreSource: centre.source,
      centreSample: centre.sampleSize,
      relative: Number((price / centre.price).toFixed(3)),
      demandFactor: Number(ticketDemandFactor(price, centre).toFixed(3)),
      fanInterestPerWeek: Number(ticketPriceFanInterestDelta(price, centre).toFixed(2)),
      revenueMaximisingPrice: optimal.price,
      profileVersion: TICKET_DEMAND_PROFILE.version
    };
  }

  getMentorshipState(teamId = this.controlledTeamId) {
    const normalizedTeamId = String(teamId || this.controlledTeamId || "").toUpperCase();
    const state = getMentorshipState(this.league, normalizedTeamId, {
      year: this.currentYear,
      week: this.currentWeek
    });
    return {
      ok: true,
      ...state,
      editable: normalizedTeamId === this.controlledTeamId
    };
  }

  assignMentorship(input = {}) {
    const normalizedTeamId = String(input.teamId || this.controlledTeamId || "").toUpperCase();
    const result = assignMentorshipCovenant(this.league, {
      ...input,
      teamId: normalizedTeamId,
      year: this.currentYear,
      week: this.currentWeek
    });
    return { ...result, state: this.getMentorshipState(normalizedTeamId) };
  }

  clearMentorship(input = {}) {
    const normalizedTeamId = String(input.teamId || this.controlledTeamId || "").toUpperCase();
    const result = clearMentorshipCovenant(this.league, {
      ...input,
      teamId: normalizedTeamId,
      year: this.currentYear,
      week: this.currentWeek
    });
    return { ...result, state: this.getMentorshipState(normalizedTeamId) };
  }

  updateOwnerState({ teamId, ticketPrice = null, staffBudget = null, training = null, rehab = null, analytics = null }) {
    const team = teamById(this.league, teamId);
    if (!team) return { ok: false, error: "Team not found." };
    if (!team.owner) team.owner = buildOwnerProfile(this.rng);
    // S93 — a facility is no longer typed in.
    //
    // This is the same hole S63 closed on the Coaching Staff sheet eight lines
    // up, left open on the sheet next to it: three number boxes, free, any value
    // in [40, 99], writing the strongest input to the S90 development
    // environment. `buildFranchiseEconomics` generates every club in [64, 82],
    // so the panel let the player set a level seventeen points above the entire
    // league distribution, on turn one, forever, for nothing. Facility level now
    // comes only from `investInFacility`, priced against `owner.cash`. See
    // src/domain/facilityInvestment.js for the measurement that forced this.
    const attemptedFacilityWrite = [
      [training, team.owner.facilities?.training],
      [rehab, team.owner.facilities?.rehab],
      [analytics, team.owner.facilities?.analytics]
    ].some(([next, existing]) => next != null && Math.round(Number(next)) !== Math.round(Number(existing)));

    if (attemptedFacilityWrite) {
      return {
        ok: false,
        error: "Facility level is set by what you build, not by hand. Invest club cash through the facilities market to change it.",
        reasonCode: "facilities-readonly"
      };
    }

    if (ticketPrice != null) team.owner.ticketPrice = clamp(Math.round(Number(ticketPrice)), 35, 450);
    if (staffBudget != null) team.owner.staffBudget = clamp(Math.round(Number(staffBudget)), 10_000_000, 70_000_000);
    team.cultureProfile = cultureIdentity(team, teamPlayersAll(this.league, teamId));
    team.owner.expectation = buildOwnerExpectation(team, teamPlayersAll(this.league, teamId), this.league.transactionLog || [], {
      currentWeek: this.currentWeek
    });
    this.logTransaction({
      type: "owner-update",
      teamId,
      details: {
        ticketPrice: team.owner.ticketPrice,
        staffBudget: team.owner.staffBudget
      }
    });
    return { ok: true, owner: team.owner };
  }

  /**
   * The facilities market (S93) — what each wing costs to build, what the club
   * can afford, and what this year's allowance still permits.
   *
   * Every number is derived from live state through the same functions the
   * command uses, so the panel cannot quote a price the engine will not charge.
   */
  getFacilitiesMarket(teamId = this.controlledTeamId) {
    const team = teamById(this.league, teamId);
    if (!team) return { ok: false, error: "Team not found." };
    if (!team.owner) team.owner = buildOwnerProfile(this.rng);
    const allowance = facilityAllowanceState(team.owner, this.currentYear);
    const centres = {};
    for (const key of FACILITY_KEYS) {
      const values = this.league.teams
        .map((row) => Number(row?.owner?.facilities?.[key]))
        .filter((value) => Number.isFinite(value));
      centres[key] = values.length
        ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2))
        : null;
    }
    return {
      ok: true,
      teamId: String(teamId || "").toUpperCase(),
      year: this.currentYear,
      cash: Math.round(Number(team.owner.cash) || 0),
      allowance,
      leagueCentres: centres,
      profileVersion: FACILITY_INVESTMENT_PROFILE.version,
      minimumCashReserve: FACILITY_INVESTMENT_PROFILE.minimumCashReserve,
      // The recurring claim is the real constraint, so it is shown, not buried.
      annualUpkeep: totalFacilityUpkeep(team.owner),
      operatingLiquidity: measureOwnerOperatingLiquidity(team.owner),
      capitalReturn: team.owner.capitalReturn || null,
      facilities: FACILITY_KEYS.map((key) => ({
        facility: key,
        upkeep: facilityUpkeepCost(Number(team.owner.facilities?.[key] ?? FACILITY_INVESTMENT_PROFILE.floor)),
        upkeepAfterNextPoint: facilityUpkeepCost(
          Math.min(FACILITY_INVESTMENT_PROFILE.ceiling, Number(team.owner.facilities?.[key] ?? FACILITY_INVESTMENT_PROFILE.floor) + 1)
        ),
        ...facilityInvestmentQuote(team.owner, this.currentYear, key, 1)
      })),
      editable: String(teamId || "").toUpperCase() === String(this.controlledTeamId || "").toUpperCase()
    };
  }

  /**
   * Buy facility points with club cash.
   *
   * The single write path for `owner.facilities`. The AI investment round
   * (`src/engine/facilityMarket.js`) calls the same priced domain functions, so
   * there is exactly one cost model in the codebase.
   */
  investInFacility({ teamId = this.controlledTeamId, facility, points = 1 } = {}) {
    const normalizedTeamId = String(teamId || this.controlledTeamId || "").toUpperCase();
    const team = teamById(this.league, normalizedTeamId);
    if (!team) return { ok: false, error: "Team not found." };
    if (!team.owner) team.owner = buildOwnerProfile(this.rng);
    if (!isFacilityKey(facility)) {
      return { ok: false, error: `Unknown facility "${facility}".`, reasonCode: "facility-unknown" };
    }

    const verdict = evaluateFacilityInvestment(team.owner, this.currentYear, facility, points);
    if (!verdict.ok) return { ...verdict, market: this.getFacilitiesMarket(normalizedTeamId) };

    applyFacilityInvestment(team.owner, this.currentYear, facility, verdict.quote);
    // The development centres are keyed on a revision that now has to notice a
    // facility change inside a league year — see developmentEnvironmentCentres.
    this._developmentCentresRevision = null;
    this.logTransaction({
      type: "facility-investment",
      teamId: normalizedTeamId,
      details: {
        facility,
        points: verdict.quote.granted,
        from: verdict.quote.current,
        to: verdict.quote.target,
        cost: verdict.quote.cost,
        cashAfter: Math.round(Number(team.owner.cash) || 0)
      }
    });
    this.logNews(
      `${team.name || normalizedTeamId} invests ${(verdict.quote.cost / 1_000_000).toFixed(1)}M in ${facility}`,
      { year: this.currentYear, teamId: normalizedTeamId, facility, to: verdict.quote.target }
    );
    return {
      ok: true,
      facility,
      from: verdict.quote.current,
      to: verdict.quote.target,
      points: verdict.quote.granted,
      cost: verdict.quote.cost,
      owner: team.owner,
      market: this.getFacilitiesMarket(normalizedTeamId)
    };
  }

  /**
   * The coaching market (S63) — named candidates, priced against the staff
   * budget, in place of the raw numeric staff editor.
   */
  getCoachingMarket({ teamId = this.controlledTeamId, role = "headCoach" } = {}) {
    const market = buildCoachingMarket(this.league, teamId, role);
    if (!market.ok) return market;
    return { ...market, receipts: getCoachingMarketReceipts(this.league) };
  }

  /**
   * Keep the coaching tree's head-coach node in step with the staff sheet.
   *
   * The tree is the *name authority* for head coaches: `CoachingService`
   * re-syncs `team.staff.headCoach.name` from its node every time it builds
   * (`ensureAuthority`). So changing the staff sheet alone is not a change at
   * all — the next dashboard build silently reverts it, which is why a hire had
   * to touch both or ship a coach whose name reverted to his predecessor's.
   *
   * Retiring the old node and registering the new one keeps the lineage honest
   * too: the departing coach stays in the tree as a real career, rather than
   * being overwritten by whoever replaced him.
   */
  syncHeadCoachIdentity(team) {
    if (!team?.staff?.headCoach) return;
    if (!this.league.coachingTree) initCoachingTree(this.league);
    const nodes = this.league.coachingTree.nodes || {};
    for (const node of Object.values(nodes)) {
      if (node.currentTeamId === team.id && node.role === "HC") {
        node.role = "departed";
        node.currentTeamId = null;
      }
    }
    registerRootHeadCoach(this.league, team, team.staff.headCoach, this.currentYear);
  }

  hireCoach({ teamId = this.controlledTeamId, role, candidateId } = {}) {
    const result = hireCoach(this.league, { teamId, role, candidateId });
    if (result.ok) {
      const team = teamById(this.league, teamId);
      if (role === "headCoach") this.syncHeadCoachIdentity(team);
      applyStaffToCoaching(team);
      team.schemeIdentity = schemeIdentityLabel(team);
      team.cultureProfile = cultureIdentity(team, teamPlayersAll(this.league, teamId));
      this.logTransaction({ type: "coach-hire", teamId, details: { role, name: result.receipt.name } });
      this.logNews(`${teamId} hires ${result.receipt.name} as ${result.receipt.roleLabel}.`, {
        teamId,
        kind: "coach-hire"
      });
    }
    return result;
  }

  fireCoach({ teamId = this.controlledTeamId, role } = {}) {
    const result = fireCoach(this.league, { teamId, role });
    if (result.ok) {
      const team = teamById(this.league, teamId);
      if (role === "headCoach") this.syncHeadCoachIdentity(team);
      applyStaffToCoaching(team);
      team.schemeIdentity = schemeIdentityLabel(team);
      team.cultureProfile = cultureIdentity(team, teamPlayersAll(this.league, teamId));
      this.logTransaction({ type: "coach-fire", teamId, details: { role, name: result.receipt.name } });
      this.logNews(`${teamId} parts ways with ${result.receipt.name}.`, { teamId, kind: "coach-fire" });
    }
    return result;
  }

  /**
   * The post-game podium (S63) — the pending question and the GM's own record.
   */
  getPressRoom(teamId = this.controlledTeamId) {
    return {
      teamId,
      pending: getPendingPressQuestion(this.league, teamId),
      receipts: getPressReceipts(this.league)
    };
  }

  answerPressQuestion({ teamId = this.controlledTeamId, responseId, questionId = null } = {}) {
    const result = answerPressQuestion(this.league, { teamId, responseId, questionId });
    if (result.ok) {
      this.logTransaction({
        type: "press-response",
        teamId,
        details: { responseId: result.receipt.responseId, week: result.receipt.week, promised: result.promised }
      });
      this.logNews(`${teamId} at the podium: ${result.receipt.label}.`, {
        teamId,
        kind: "press-response",
        week: result.receipt.week
      });
    }
    return result;
  }

  getTradeOffers() {
    return getInboundTradeOffers(this);
  }

  respondToTradeOffer(payload = {}) {
    const result = respondToInboundTradeOffer(this, payload);
    if (result.ok && result.offer?.status === "accepted") {
      this.logNews(
        `${result.offer.fromTeamId}'s trade offer accepted — ${result.offer.requestedPlayers?.[0]?.name || "the player"} is on the move.`,
        { type: "trade", teamId: this.controlledTeamId, offerId: result.offer.id }
      );
    }
    return result;
  }

  registerOwnerUltimatumPressure() {
    const team = teamById(this.league, this.controlledTeamId);
    if (!team?.owner) return null;
    // The final regular-season advance resolves this year's mandate before
    // updating owner pressure. Never issue another already-expired mandate.
    if (this.currentWeek > this.sportRules.structure.regularSeasonWeeks) return null;
    const roster = teamPlayersAll(this.league, team.id);
    // Recompute with post-drift patience so the ultimatum gate sees live truth.
    team.owner.expectation = buildOwnerExpectation(team, roster, this.league.transactionLog || [], {
      currentWeek: this.currentWeek
    });
    const ultimatum = team.owner.expectation?.ultimatum;
    if (!ultimatum?.active) return null;
    // Where the owner can replace his general manager, the demand says so.
    // In a first season he can only warn, so the demand does not threaten it.
    if (this.getCareerStakes().firing && tenureSeasons(this.league, this.getGmCareer().tenure).length >= 1) {
      ultimatum.consequence = "a new general manager";
    }
    if (!Array.isArray(this.league.gmCommitments)) this.league.gmCommitments = [];
    const existing = this.league.gmCommitments.find(
      (entry) =>
        entry.teamId === team.id &&
        entry.choiceId === "owner-ultimatum" &&
        entry.createdYear === this.currentYear
    );
    if (existing) return existing;
    // The ultimatum's consequence enters the commitment board as a real
    // decision-pressure record with a season-end deadline and win target.
    const commitment = {
      id: `OWNER-ULT-${this.currentYear}-${team.id}`,
      decisionEntryId: null,
      teamId: team.id,
      decisionId: "owner-ultimatum",
      choiceId: "owner-ultimatum",
      label: `Owner ultimatum: reach ${ultimatum.targetWins} wins`,
      promise: ultimatum.message,
      status: "active",
      createdYear: this.currentYear,
      createdWeek: this.currentWeek,
      deadlineYear: this.currentYear,
      deadlineWeek: this.sportRules.structure.regularSeasonWeeks + 1,
      baselineTransactionSeq: Number(this.league.transactionSeq || 0),
      baselineQbIds: [],
      baselineCapSpace: 0,
      immediateError: null,
      targetWins: ultimatum.targetWins,
      consequence: ultimatum.consequence
    };
    this.league.gmCommitments.push(commitment);
    this.league.gmCommitments = this.league.gmCommitments.slice(-120);
    // The ultimatum is the warning the owner must have given before he can act.
    recordOwnerWarning(this.league, this.gmCareerContext(), { kind: "ultimatum", year: this.currentYear, week: this.currentWeek });
    // beatReporter's newsLog is the Priority Inbox source; logNews feeds the
    // transaction-style feed. Announce through both so the CRITICAL inbox item
    // and the news trail both exist.
    reportOwnerUltimatum(this.league, {
      teamId: team.id,
      message: ultimatum.message,
      targetWins: ultimatum.targetWins,
      consequence: ultimatum.consequence,
      year: this.currentYear,
      week: this.currentWeek
    });
    this.logNews(`Owner ultimatum issued: ${ultimatum.message}`, {
      type: "owner-ultimatum",
      teamId: team.id,
      targetWins: ultimatum.targetWins,
      consequence: ultimatum.consequence
    });
    return commitment;
  }

  refreshChemistryAndSchemeFit() {
    for (const team of this.league.teams) {
      const roster = teamPlayersAll(this.league, team.id);
      for (const player of roster) {
        player.schemeFit = computeSchemeFit(player, team);
      }
      team.chemistry = computeTeamChemistry(roster, team);
      team.schemeIdentity = schemeIdentityLabel(team);
      team.cultureProfile = cultureIdentity(team, roster);
      if (team.owner) {
        team.owner.expectation = buildOwnerExpectation(team, roster, this.league.transactionLog || [], {
          currentWeek: this.currentWeek
        });
      }
      team.weeklyPlan = this.buildWeeklyPlan(team.id);
    }
  }

  processOwnerFinances(weekResult) {
    const settings = this.getLeagueSettings();
    if (!settings.enableOwnerMode) return;
    for (const game of weekResult.games || []) {
      const home = teamById(this.league, game.homeTeamId);
      const away = teamById(this.league, game.awayTeamId);
      if (!home?.owner || !away?.owner) continue;
      const homeModifiers = teamWorldStateModifiers(home, teamPlayersAll(this.league, home.id));
      const awayModifiers = teamWorldStateModifiers(away, teamPlayersAll(this.league, away.id));
      const attendanceFactorHome = clamp(
        (home.owner.fanInterest || 70) / 100 + homeModifiers.fanInterestWeeklyDelta * 0.02 + this.rng.float(-0.08, 0.08),
        0.52,
        1.12
      );
      const attendanceFactorAway = clamp(
        (away.owner.fanInterest || 70) / 100 + awayModifiers.fanInterestWeeklyDelta * 0.02 + this.rng.float(-0.08, 0.08),
        0.52,
        1.12
      );
      // S93 — the gate finally responds to what the club charges for it.
      //
      // Measured before this term existed: a 4.59x price multiple returned a
      // 4.61x revenue multiple and fan interest ended identical in every
      // scenario. Price was a free money dial. Demand is measured against the
      // LEAGUE'S OWN mean price, never a literal, so a club priced at the league
      // mean is affected by exactly nothing — the same centred-differentiator
      // law S71 and S90 had to be rescued into. See src/domain/ticketDemand.js.
      const priceCentre = this.ticketPriceCentre();
      const homeDemand = ticketDemandFactor(home.owner.ticketPrice || 120, priceCentre);
      const awayDemand = ticketDemandFactor(away.owner.ticketPrice || 120, priceCentre);
      const homeRevenue = Math.round(
        home.owner.marketSize * (home.owner.ticketPrice || 120) * 66_500 * attendanceFactorHome * homeDemand
      );
      const awayRevenue = Math.round(
        away.owner.marketSize * (away.owner.ticketPrice || 120) * 24_000 * attendanceFactorAway * awayDemand
      );
      home.owner.finances.revenueYtd += homeRevenue;
      away.owner.finances.revenueYtd += awayRevenue;
      home.owner.finances.expensesYtd += Math.round((home.owner.staffBudget || 25_000_000) / this.sportRules.structure.regularSeasonWeeks);
      away.owner.finances.expensesYtd += Math.round((away.owner.staffBudget || 25_000_000) / this.sportRules.structure.regularSeasonWeeks);
      home.owner.cash += homeRevenue - Math.round((home.owner.staffBudget || 25_000_000) / this.sportRules.structure.regularSeasonWeeks);
      away.owner.cash += awayRevenue - Math.round((away.owner.staffBudget || 25_000_000) / this.sportRules.structure.regularSeasonWeeks);
      const updatePressure = (team, won, modifiers) => {
        const owner = team.owner;
        const pressurePenalty = owner.personality === "win-now" || owner.priorities?.championships >= 85 ? 1.2 : 0.8;
        const expectation = buildOwnerExpectation(team, teamPlayersAll(this.league, team.id), this.league.transactionLog || [], {
          currentWeek: this.currentWeek
        });
        const expectationDrift = expectation.paceGap < 0 ? Math.abs(expectation.paceGap) * 0.22 : -Math.min(0.5, expectation.paceGap * 0.08);
        // S93 — what the club charges at the gate is now part of how the fan base
        // feels about it. Zero at the league mean price, so this redistributes
        // goodwill between clubs instead of taxing or subsidising the league.
        const pricePressure = ticketPriceFanInterestDelta(owner.ticketPrice || 120, this.ticketPriceCentre());
        const interestDelta = (won
          ? 1.2 + modifiers.fanInterestWeeklyDelta - Math.max(0, expectationDrift * 0.3)
          : -1.1 * pressurePenalty + modifiers.fanInterestWeeklyDelta - expectationDrift) + pricePressure;
        owner.fanInterest = clamp(Math.round((owner.fanInterest || 70) + interestDelta), 20, 100);
        owner.expectation = buildOwnerExpectation(team, teamPlayersAll(this.league, team.id), this.league.transactionLog || [], {
          currentWeek: this.currentWeek
        });
        owner.hotSeat = owner.expectation.heat >= (owner.personality === "win-now" ? 58 : 66);
      };
      updatePressure(home, game.winnerId === game.homeTeamId, homeModifiers);
      updatePressure(away, game.winnerId === game.awayTeamId, awayModifiers);
    }
  }

  startSeason(year) {
    this.currentYear = year;
    resetTeamSeasonState(this.league, year);
    if (this.league.capModel?.version === 'nfl-modern-cap-v1') this.league.financialYear = year;
    const settings = this.getLeagueSettings();
    const era = this.getEraProfile();
    const scaledCap = salaryCapForSeason(this.league.capModel || legacySalaryCapModel(this.startYear), year, settings.capGrowthRate);
    for (const team of this.league.teams) {
      this.league.teamCapOverride[team.id] = scaledCap;
      if (!team.scheme) team.scheme = { passRate: 0.54, aggression: 0.5 };
      team.scheme.passRate = Number(clamp((team.scheme.passRate || 0.54) + era.passRateDelta * 0.35, 0.34, 0.72).toFixed(2));
      if (!team.owner) team.owner = buildOwnerProfile(this.rng, team.owner);
      team.owner.finances = { revenueYtd: 0, expensesYtd: 0 };
    }
    this.refreshChemistryAndSchemeFit();
    this.ensureDraftPickAssets();
    recalculateAllTeamRatings(this.league);
    this.statBook.reindexPlayers();
    this.phase = seasonOpeningPhaseId(this.sportRules.calendar);
    this.currentWeek = 1;
    this.weekResultsCurrentSeason = [];
    // Completed seasons are served from league.history[].weekly; keeping them in
    // weeklyHistory too made it grow without bound for the life of the franchise.
    pruneWeeklyHistory(this.league, year);
    this.latestPostseason = null;
    this.postseasonState = null;
    this.lastAwardSummary = null;
    this.pendingSeasonWrap = null;
    this.seasonSchedule = this.sportRules.competition.buildSchedule({
      league: this.league,
      year,
      previousDivisionRanks: this.previousDivisionRanks,
      rng: this.rng
    });
    this.league.pendingWaiverClaims = [];
    for (const team of this.league.teams) {
      team.weeklyPlan = this.buildWeeklyPlan(team.id);
    }
    this.league.timeCapsule = buildPreseasonPredictions({
      league: this.league,
      year,
      controlledTeamId: this.controlledTeamId,
      seedState: this.rng.seed
    });
    this.logNews(`Beat reporter goes on record: ${this.league.timeCapsule.predictions.length} preseason predictions for ${year}`, {
      year,
      kind: "time-capsule",
      lines: this.league.timeCapsule.predictions.map((p) => p.text)
    });
    this.prepareDraft({ scoutingOnly: true });
  }
  setControlledTeam(teamId) {
    const next = teamById(this.league, teamId);
    if (next) {
      if (next.id !== this.controlledTeamId) invalidateChallengeSetup(this, "club-changed");
      // Situational calls are the player's standing posture, carried only by the
      // team they control: they follow the GM to the new club and never stay
      // behind on a club the CPU now runs.
      const previous = teamById(this.league, this.controlledTeamId);
      if (previous && previous !== next && previous.situationalCalls) {
        next.situationalCalls = previous.situationalCalls;
        delete previous.situationalCalls;
      }
      this.controlledTeamId = teamId;
      // Career bookkeeping only — whether this switch was ALLOWED is decided at
      // the command boundary (franchiseAuthority.js), never here.
      this.getGmCareer();
    }
    return this.controlledTeamId;
  }

  // ── GM career: tenure, dismissal, job market ───────────────────────────────

  gmCareerContext() {
    return { controlledTeamId: this.controlledTeamId, currentYear: this.currentYear };
  }

  /** The league's career state, created or repaired on first read. */
  getGmCareer() {
    return ensureGmCareer(this.league, this.gmCareerContext());
  }

  getCareerStakes() {
    return resolveCareerStakes(this.getLeagueSettings(), { commissionerLobby: this.league.commissionerLobby === true });
  }

  getGmCareerState() {
    return buildGmCareerView(this);
  }

  /** A live commissioner lobby keeps its existing behaviour: no firing, free choice of club. */
  setCommissionerLobbyActive(active) {
    if (active === true) invalidateChallengeSetup(this, "commissioner-mode");
    this.league.commissionerLobby = active === true;
    return this.league.commissionerLobby;
  }

  resignAsGm() {
    if (isGmDismissed(this.league)) {
      return { ok: false, reasonCode: "career-on-market", error: "You are already without a club. Choose your next job." };
    }
    const team = teamById(this.league, this.controlledTeamId);
    if (!team) return { ok: false, reasonCode: "career-no-club", error: "You do not run a club to resign from." };
    endTenure(this, { reason: "resigned" });
    this.resetOwnerForNewGm(team);
    return { ok: true, teamId: team.id };
  }

  takeJobOffer(teamId) {
    const previous = teamById(this.league, this.controlledTeamId);
    const accepted = beginTenureFromOffer(this, teamId);
    if (!accepted.ok) return accepted;
    const next = teamById(this.league, accepted.teamId);
    this.setControlledTeam(accepted.teamId);
    if (previous && previous !== next) this.resetOwnerForNewGm(previous);
    this.resetOwnerForNewGm(next);
    this.logNews(`${next.name || next.id} hire a new general manager`, { type: "gm-hired", teamId: next.id, year: this.currentYear });
    return { ok: true, teamId: next.id, kind: accepted.kind };
  }

  /** A new general manager starts with the patience this league's difficulty grants. */
  resetOwnerForNewGm(team) {
    if (!team?.owner) return;
    const patience = Number(this.getLeagueSettings().ownerPatience);
    if (!Number.isFinite(patience)) throw new Error("Owner patience for a new general manager must be a finite number.");
    team.owner.patience = clamp(patience, 0.05, 0.95);
    team.owner.expectation = buildOwnerExpectation(team, teamPlayersAll(this.league, team.id), this.league.transactionLog || [], {
      currentWeek: this.currentWeek
    });
    team.owner.hotSeat = false;
  }

  getSituationalCalls(teamId = this.controlledTeamId) {
    const team = teamById(this.league, teamId);
    if (!team) return null;
    return normalizeSituationalCalls(team.situationalCalls);
  }

  setSituationalCalls({ teamId = this.controlledTeamId, fourthDown = null, twoMinute = null } = {}) {
    const team = teamById(this.league, teamId);
    if (!team) return { ok: false, error: "Team not found." };
    if (fourthDown != null && !FOURTH_DOWN_POSTURES.includes(fourthDown)) {
      return { ok: false, error: "Choose Conservative, By the book or Aggressive for fourth downs.", reasonCode: "situational-calls-invalid" };
    }
    if (twoMinute != null && !TWO_MINUTE_POSTURES.includes(twoMinute)) {
      return { ok: false, error: "Choose Protect the ball, Standard or Hurry-up for the two-minute drill.", reasonCode: "situational-calls-invalid" };
    }
    const current = normalizeSituationalCalls(team.situationalCalls);
    team.situationalCalls = normalizeSituationalCalls({
      fourthDown: fourthDown ?? current.fourthDown,
      twoMinute: twoMinute ?? current.twoMinute
    });
    return { ok: true, teamId: team.id, situationalCalls: { ...team.situationalCalls } };
  }

  getControlledTeam() {
    return teamById(this.league, this.controlledTeamId);
  }

  getSetupState() {
    const controlledTeam = this.getControlledTeam();
    return {
      phase: this.phase,
      currentYear: this.currentYear,
      currentWeek: this.currentWeek,
      seasonsSimulated: this.seasonsSimulated,
      mode: this.mode,
      controlledTeamId: this.controlledTeamId,
      controlledTeamName: controlledTeam?.name || null,
      controlledTeamAbbrev: controlledTeam?.abbrev || controlledTeam?.id || null,
      teams: this.league.teams.map(toTeamIdentity)
    };
  }

  getTeamCapSummary(teamId) {
    return this.services.contracts.getCapSummary(teamId);
  }

  getRosterNeedSummary(teamId) {
    const roster = activeRosterPlayers(this.league, teamId);
    const counts = {};
    for (const player of roster) counts[player.position] = (counts[player.position] || 0) + 1;
    return Object.entries(ROSTER_TEMPLATE).map(([position, target]) => ({
      position,
      target,
      current: counts[position] || 0,
      delta: (counts[position] || 0) - target
    }));
  }

  refreshTeamDepthChart(teamId, { preserveOrder = false } = {}) {
    const team = teamById(this.league, teamId);
    if (!team) return;
    const roster = getRosterCandidates(this.league, teamId);
    const chart = defaultDepthChartForTeam(roster, team);
    if (!this.league.depthCharts[teamId]) this.league.depthCharts[teamId] = {};
    for (const [position, ids] of Object.entries(chart)) {
      const existing = this.league.depthCharts[teamId][position];
      // Interactive maintenance reconciles membership without replacing the
      // GM's order. Unlisted arrivals go after incumbents; CPU clubs retain
      // their ordinary merit-based depth rebuild.
      const retained = preserveOrder && Array.isArray(existing)
        ? [...new Set(existing.filter(id => ids.includes(id)))] : [];
      this.league.depthCharts[teamId][position] = [...retained, ...ids.filter(id => !retained.includes(id))];
    }
  }

  runAiTeamMaintenance() {
    // Draft selections are added after the prior lookup snapshot. Refresh once
    // before the batch so newly drafted players can be mutated by ID.
    this.rebuildLookupIndexes();
    const warnings = [];
    const recordStall = (teamId, stage, playerId, result) => {
      const warning = { teamId, stage, playerId, error: result?.error || "Roster mutation made no progress." };
      warnings.push(warning);
      this.appendEvent("roster-maintenance-stalled", warning);
    };
    // Premium free agents belong to the competing-offer market (S62): greedy
    // maintenance only shops the depth tier so no CPU (or the player) can
    // bypass market competition for difference-makers.
    // Hot path (S62): the pool was re-filtered from the full player array on
    // EVERY call inside per-team position loops (~1-3M comparisons per week).
    // One cached scan now serves the walk; signings remove the player from the
    // cache, releases invalidate it so cut players stay signable this week.
    let faPoolCache = null;
    const freeAgentPool = () => {
      if (!faPoolCache) {
        this.trackCounter("fa-pool-scans", 1);
        faPoolCache = this.league.players.filter(
          (player) =>
            player.status === "active" &&
            player.teamId === "FA" &&
            (player.overall || 0) < PREMIUM_FA_OVERALL
        );
      }
      return faPoolCache;
    };
    const consumeFreeAgent = (player) => {
      if (faPoolCache && player) faPoolCache = faPoolCache.filter((row) => row.id !== player.id);
    };
    const invalidateFreeAgentPool = () => {
      faPoolCache = null;
    };

    const findBestPracticePlayer = (teamId, position = null) =>
      sortPlayersForDepth(
        practicePlayers(this.league, teamId).filter((player) => (position ? player.position === position : true)),
        teamById(this.league, teamId)
      )[0] || null;

    const findWorstActivePlayer = (teamId) =>
      activeRosterPlayers(this.league, teamId)
        .slice()
        .sort((a, b) => a.overall - b.overall || b.age - a.age)
        .find((player) => player.position !== "QB" || activePositionCount(teamId, "QB") > 2) || null;

    const activePositionCount = (teamId, position) =>
      activeRosterPlayers(this.league, teamId).filter((player) => player.position === position).length;

    for (const team of this.league.teams) {
      if (team.id === this.controlledTeamId) {
        this.refreshTeamDepthChart(team.id, { preserveOrder: true });
        continue;
      }

      while (activeRosterPlayers(this.league, team.id).length > MAX_ACTIVE_ROSTER) {
        const movable = practicePlayers(this.league, team.id).length < MAX_PRACTICE_SQUAD
          ? activeRosterPlayers(this.league, team.id)
              .slice()
              .filter((player) => validatePracticeSquadAddition({ players: practicePlayers(this.league, team.id), player, settings: this.getLeagueSettings() }).ok)
              .sort((a, b) => a.overall - b.overall || b.age - a.age)[0]
          : null;

        if (movable) {
          movable.rosterSlot = "practice";
          continue;
        }

        const cutCandidate = findWorstActivePlayer(team.id);
        if (!cutCandidate) break;
        const released = this.releasePlayer({ teamId: team.id, playerId: cutCandidate.id, toWaivers: false, deferReindex: true });
        if (released.ok) invalidateFreeAgentPool();
        if (!released.ok) {
          recordStall(team.id, "active-cuts", cutCandidate.id, released);
          break;
        }
      }

      const needs = this.getRosterNeedSummary(team.id)
        .filter((entry) => entry.delta < 0)
        .sort((a, b) => a.delta - b.delta);
      const strategy = team.strategyProfile || "balanced";
      const depthUsage = this.getDepthChartSnapShare(team.id, { includePlayers: true });
      const coreThreshold = strategy === "contender" ? 0.65 : strategy === "rebuild" ? 0.58 : 0.62;

      for (const [position, rows] of Object.entries(depthUsage)) {
        const coreRows = rows
          .filter((row) => row.snapShare >= coreThreshold)
          .slice(0, 3);
        for (const row of coreRows) {
          const current = this.activePlayerOnTeam(row.playerId, team.id);
          if (!current) continue;
          const floor =
            strategy === "contender" ? 74 : strategy === "rebuild" ? 68 : 71;
          if ((current.overall || 60) >= floor) continue;
          const candidate = sortPlayersForDepth(
            freeAgentPool().filter((player) => player.position === position && player.overall >= current.overall + 3),
            team
          )[0];
          if (!candidate) continue;
          const sign = this.signFreeAgent({ teamId: team.id, playerId: candidate.id, deferReindex: true });
          if (!sign.ok) continue;
          consumeFreeAgent(candidate);
          const swapped = this.releasePlayer({ teamId: team.id, playerId: current.id, toWaivers: false, deferReindex: true });
          if (swapped.ok) invalidateFreeAgentPool();
        }
      }

      for (const need of needs) {
        const missing = Math.abs(need.delta);
        for (let i = 0; i < missing; i += 1) {
          const promote = findBestPracticePlayer(team.id, need.position);
          if (promote && activeRosterPlayers(this.league, team.id).length < MAX_ACTIVE_ROSTER) {
            if(activatePracticePlayer(this.league,promote).ok) continue;
          }
          if (activeRosterPlayers(this.league, team.id).length >= MAX_ACTIVE_ROSTER) break;
          const candidates = sortPlayersForDepth(
            freeAgentPool().filter((player) => player.position === need.position),
            team
          );
          const best =
            strategy === "rebuild"
              ? candidates.find((player) => player.age <= 25) || candidates[0]
              : strategy === "contender"
                ? candidates[0]
                : candidates.find((player) => player.contract?.capHit <= 8_000_000) || candidates[0];
          if (!best) break;
          const signed = this.signFreeAgent({ teamId: team.id, playerId: best.id, deferReindex: true });
          if (!signed.ok) break;
          consumeFreeAgent(best);
        }
      }

      while (activeRosterPlayers(this.league, team.id).length < MAX_ACTIVE_ROSTER) {
        const promote = findBestPracticePlayer(team.id);
        if (promote) {
          if(activatePracticePlayer(this.league,promote).ok) continue;
        }
        const bestOverallFa = sortPlayersForDepth(freeAgentPool(), team)[0];
        if (!bestOverallFa) break;
        const signed = this.signFreeAgent({ teamId: team.id, playerId: bestOverallFa.id, deferReindex: true });
        if (!signed.ok) break;
        consumeFreeAgent(bestOverallFa);
      }

      while (true) {
        const practice = practicePlayers(this.league, team.id).slice().sort((a, b) => b.overall - a.overall || a.age - b.age);
        const { rejected } = selectEligiblePracticeSquad(practice, this.getLeagueSettings());
        const practiceCut = rejected.at(-1);
        if (!practiceCut) break;
        const released = this.releasePlayer({ teamId: team.id, playerId: practiceCut.id, toWaivers: false, deferReindex: true });
        if (released.ok) invalidateFreeAgentPool();
        if (!released.ok) {
          recordStall(team.id, "practice-cuts", practiceCut.id, released);
          break;
        }
      }

      this.refreshTeamDepthChart(team.id);
    }

    recalculateAllTeamRatings(this.league);
    this.statBook.reindexPlayers();
    this.rebuildLookupIndexes();
    const receipt = { year: this.currentYear, week: this.currentWeek, ok: warnings.length === 0, warnings };
    this.league.lastRosterMaintenance = receipt;
    return receipt;
  }

  applyStartScenario(payload = {}) {
    const validation = validateStartScenario(payload);
    if (!validation.ok) return validation;
    const teamId = this.controlledTeamId;
    const team = teamById(this.league, teamId);
    if (!team) {
      return { ok: false, reasonCode: "START_SCENARIO_TEAM_MISSING", error: "Controlled team not found." };
    }
    const existing = this.league.startScenarioReceipt || null;
    if (existing) {
      const sameSelections = JSON.stringify(existing.selections) === JSON.stringify(validation.value.selections);
      if (sameSelections) return { ok: true, idempotent: true, receipt: existing };
      return {
        ok: false,
        reasonCode: "START_SCENARIO_ALREADY_APPLIED",
        error: "The opening franchise contract has already been applied."
      };
    }

    const plan = getStartScenarioPlan(validation.value.selections);
    team.scheme = {
      ...(team.scheme || {}),
      passRate: plan.identity.passRate,
      aggression: plan.identity.aggression
    };
    team.openingIdentity = plan.identity.id;
    team.owner = buildOwnerProfile(this.rng, team.owner);
    team.owner.patience = plan.pressure.patience;
    team.owner.personality = plan.pressure.personality;
    team.owner.priorities = {
      ...(team.owner.priorities || {}),
      ...plan.pressure.priorities
    };
    team.strategyProfile = plan.pressure.strategyProfile;
    team.openingContractStrategy = {
      profile: plan.pressure.strategyProfile,
      activeThroughYear: this.startYear
    };

    const roster = teamPlayersAll(this.league, teamId);
    for (const player of roster) player.schemeFit = computeSchemeFit(player, team);
    team.chemistry = computeTeamChemistry(roster, team);
    team.schemeIdentity = schemeIdentityLabel(team);
    team.cultureProfile = cultureIdentity(team, roster);
    team.owner.expectation = buildOwnerExpectation(team, roster, this.league.transactionLog || [], {
      currentWeek: this.currentWeek
    });
    team.weeklyPlan = this.buildWeeklyPlan(teamId);

    const scoutingState = this.ensureScoutingTeamState(teamId);
    scoutingState.startScenarioDirective = {
      mode: plan.scouting.mode,
      status: plan.scouting.mode === "decline-director-first" ? "declined" : "pending-draft-class",
      pointsReserved: Number(plan.scouting.pointsReserved || 0),
      reservationCredited: false,
      appliedProspectId: null
    };

    const receipt = {
      schemaVersion: validation.value.schemaVersion,
      receiptId: ["opening", this.startYear, teamId, "v" + validation.value.schemaVersion].join("-"),
      teamId,
      appliedAt: { year: this.currentYear, week: this.currentWeek },
      selections: validation.value.selections,
      effects: {
        weeklyPlan: { summary: team.weeklyPlan?.summary || null, opponentTeamId: team.weeklyPlan?.opponentTeamId || null },
        identity: {
          id: plan.identity.id,
          label: plan.identity.label,
          description: plan.identity.description,
          passRate: team.scheme.passRate,
          aggression: team.scheme.aggression,
          schemeIdentity: team.schemeIdentity
        },
        pressure: {
          id: plan.pressure.id,
          label: plan.pressure.label,
          description: plan.pressure.description,
          patience: team.owner.patience,
          personality: team.owner.personality,
          strategyProfile: team.strategyProfile,
          mandate: team.owner.expectation?.mandate || null
        },
        scouting: {
          id: plan.scouting.id,
          label: plan.scouting.label,
          description: plan.scouting.description,
          status: scoutingState.startScenarioDirective.status,
          pointsReserved: Number(plan.scouting.pointsReserved || 0),
          pointsRemaining: scoutingState.points,
          prospectId: null,
          prospect: null
        }
      }
    };
    this.league.startScenarioReceipt = receipt;
    this.applyPendingStartScenarioScoutingDirective();
    this.logTransaction({
      type: "opening-contract",
      teamId,
      details: {
        identity: plan.identity.id,
        pressure: plan.pressure.id,
        firstCall: plan.scouting.id
      }
    });
    return { ok: true, idempotent: false, receipt: this.league.startScenarioReceipt };
  }

  applyPendingStartScenarioScoutingDirective() {
    const receipt = this.league.startScenarioReceipt;
    const teamId = receipt?.teamId || this.controlledTeamId;
    const state = teamId ? this.ensureScoutingTeamState(teamId) : null;
    const directive = state?.startScenarioDirective;
    if (!receipt || !directive || ["applied", "declined"].includes(directive.status)) {
      return receipt?.effects?.scouting || null;
    }
    const prospects = this.league.pendingDraft?.available || [];
    if (!prospects.length) {
      directive.status = "pending-draft-class";
      receipt.effects.scouting.status = directive.status;
      return receipt.effects.scouting;
    }
    const prospect = prospects
      .slice()
      .sort((left, right) =>
        Number(left.scouting?.rank || 999) - Number(right.scouting?.rank || 999)
        || String(left.id).localeCompare(String(right.id))
      )[0];
    if (!prospect) return receipt.effects.scouting;

    if (directive.mode === "pin-director-first") {
      const result = this.lockDraftBoard({ teamId, playerIds: [prospect.id] });
      if (!result.ok) return receipt.effects.scouting;
    } else if (directive.mode === "invest-director-first") {
      const spend = Math.max(1, Number(directive.pointsReserved || 0));
      if (!directive.reservationCredited) {
        state.points += spend;
        directive.reservationCredited = true;
      }
      const result = this.allocateScoutingPoints({ teamId, playerId: prospect.id, points: spend });
      if (!result.ok) return receipt.effects.scouting;
    }
    directive.status = "applied";
    directive.appliedProspectId = prospect.id;
    receipt.effects.scouting = {
      ...receipt.effects.scouting,
      status: "applied",
      pointsRemaining: state.points,
      prospectId: prospect.id,
      prospect: prospect.name
    };
    return receipt.effects.scouting;
  }

  ensureScoutingTeamState(teamId) {
    if (!this.league.scouting) this.league.scouting = { teams: {}, weeklyPoints: 12 };
    if (!this.league.scouting.teams[teamId]) {
      this.league.scouting.teams[teamId] = {
        points: 0,
        board: [],
        locked: false,
        evaluations: {},
        effort: {},
        flags: {},
        weeklyReports: []
      };
    }
    const state = this.league.scouting.teams[teamId];
    if (!state.evaluations) state.evaluations = {};
    if (!state.effort) state.effort = {};
    if (!state.flags) state.flags = {};
    if (!Array.isArray(state.weeklyReports)) state.weeklyReports = [];
    if (!Array.isArray(state.board)) state.board = [];
    if (!Number.isFinite(state.points)) state.points = 0;
    if (state.locked !== true) state.locked = false;
    return state;
  }

  grantWeeklyScoutingPoints() {
    for (const team of this.league.teams) {
      const state = this.ensureScoutingTeamState(team.id);
      state.points = Math.min(240, (state.points || 0) + this.getWeeklyScoutingPointGrant(team.id));
    }
  }

  initializeDraftScouting() {
    if (!this.league.pendingDraft) return;
    const availableSet = new Set(this.league.pendingDraft.available.map((prospect) => prospect.id));
    for (const team of this.league.teams) {
      const state = this.ensureScoutingTeamState(team.id);
      state.points = Math.max(state.points || 0, 40);
      state.locked = false;
      state.evaluations = Object.fromEntries(
        Object.entries(state.evaluations || {}).filter(([playerId]) => availableSet.has(playerId))
      );
      state.effort = Object.fromEntries(
        Object.entries(state.effort || {}).filter(([playerId]) => availableSet.has(playerId))
      );
      state.flags = Object.fromEntries(
        Object.entries(state.flags || {}).filter(([playerId]) => availableSet.has(playerId))
      );
      state.board = (state.board || []).filter((playerId) => availableSet.has(playerId));
    }
  }

  getScoutingBoard({ teamId = this.controlledTeamId, limit = 120 } = {}) {
    const draft = this.league.pendingDraft;
    if (!draft || (draft.completed && !Array.isArray(draft.available))) {
      // Legacy completed receipts can contain selections only. Their history
      // is valid, but they do not provide a live prospect board to display.
      return { active: false, teamId, points: 0, locked: false, weeklyReports: [], prospects: [] };
    }
    const state = this.ensureScoutingTeamState(teamId);
    const safeLimit = normalizeCount(limit, 10, 300, 120);
    const team = teamById(this.league, teamId);
    const roster = team ? teamPlayersAll(this.league, teamId) : [];
    const prospects = draft.available.slice(0, safeLimit).map((prospect) => {
      const revealed = state.evaluations[prospect.id];
      const spent = Number(state.effort[prospect.id] || 0);
      const insight = scoutingInsightForProspect(team, roster, prospect);
      return {
        playerId: prospect.id,
        player: prospect.name,
        pos: prospect.position,
        age: prospect.age,
        projectedRound: prospect.scouting?.projectedRound || null,
        rank: prospect.scouting?.rank || null,
        combine40: prospect.scouting?.combine?.forty || null,
        scoutedOverall: revealed ?? null,
        baselineScout: prospect.scouting?.scoutedOverall ?? null,
        schemeFit: insight.fit,
        fitLabel: insight.fitLabel,
        need: insight.needLabel,
        pointsSpent: spent,
        confidence: scoutingConfidence(spent, revealed != null, insight.confidenceBonus),
        flags: state.flags[prospect.id] || null
      };
    });

    if (state.locked && state.board.length) {
      prospects.sort((a, b) => {
        const ia = state.board.indexOf(a.playerId);
        const ib = state.board.indexOf(b.playerId);
        if (ia >= 0 && ib >= 0) return ia - ib;
        if (ia >= 0) return -1;
        if (ib >= 0) return 1;
        return (a.rank || 999) - (b.rank || 999);
      });
    }

    return {
      active: true,
      teamId,
      points: state.points || 0,
      locked: state.locked === true,
      board: state.board || [],
      reportThresholds: { interview: SCOUTING_INTERVIEW_THRESHOLD, medical: SCOUTING_MEDICAL_THRESHOLD },
      weeklyReports: state.weeklyReports.slice(-120).reverse(),
      prospects
    };
  }

  allocateScoutingPoints({ teamId = this.controlledTeamId, playerId, points = 10 }) {
    const draft = this.league.pendingDraft;
    if (!draft) return { ok: false, error: "No active draft scouting cycle." };
    const teamState = this.ensureScoutingTeamState(teamId);
    const spend = normalizeCount(points, 1, 60, 10);
    if ((teamState.points || 0) < spend) return { ok: false, error: "Not enough scouting points." };
    const prospect = draft.available.find((entry) => entry.id === playerId);
    if (!prospect) return { ok: false, error: "Prospect not found." };

    const hadReveal = teamState.evaluations[playerId] != null;
    const baseline = teamState.evaluations[playerId] ?? prospect.scouting?.scoutedOverall ?? prospect.overall;
    const team = teamById(this.league, teamId);
    const roster = team ? teamPlayersAll(this.league, teamId) : [];
    const insight = scoutingInsightForProspect(team, roster, prospect);
    const revealFactor = clamp(spend / 32 + insight.revealBonus, 0.08, 0.84);
    const noiseRange = Math.max(0, 2 - insight.noiseReduction);
    const noise = noiseRange ? this.rng.int(-noiseRange, noiseRange) : 0;
    const revealed = clamp(
      Math.round(baseline + (prospect.overall - baseline) * revealFactor + noise),
      45,
      99
    );

    teamState.evaluations[playerId] = revealed;
    teamState.effort[playerId] = Number(teamState.effort[playerId] || 0) + spend;
    teamState.points -= spend;

    // Investment-gated interview/medical reads (S29) — private to this team,
    // unlocked only past real spend thresholds, never handed out for free.
    if (!teamState.flags[playerId]) teamState.flags[playerId] = {};
    const flags = teamState.flags[playerId];
    const totalEffort = teamState.effort[playerId];
    if (totalEffort >= SCOUTING_INTERVIEW_THRESHOLD && !flags.makeup) {
      flags.makeup = deriveMakeupRead(prospect, this.rng);
    }
    if (totalEffort >= SCOUTING_MEDICAL_THRESHOLD && !flags.medical) {
      flags.medical = deriveMedicalRead(prospect, buildFrameNorms(this.league.players || []));
    }

    const reportKey = `${this.currentYear}-${this.currentWeek}`;
    let report = teamState.weeklyReports.find((entry) => entry.key === reportKey);
    if (!report) {
      report = {
        key: reportKey,
        year: this.currentYear,
        week: this.currentWeek,
        pointsSpent: 0,
        evaluations: []
      };
      teamState.weeklyReports.push(report);
      if (teamState.weeklyReports.length > 180) teamState.weeklyReports = teamState.weeklyReports.slice(-180);
    }
    report.pointsSpent += spend;
    const confidence = scoutingConfidence(teamState.effort[playerId], true, insight.confidenceBonus);
    const existingEvalIndex = report.evaluations.findIndex((entry) => entry.playerId === playerId);
    const evalRow = {
      playerId,
      player: prospect.name,
      pos: prospect.position,
      previous: hadReveal ? baseline : null,
      revealed,
      delta: hadReveal ? revealed - baseline : revealed - (prospect.scouting?.scoutedOverall ?? revealed),
      schemeFit: insight.fit,
      fitLabel: insight.fitLabel,
      need: insight.needLabel,
      confidence,
      pointsSpent: teamState.effort[playerId]
    };
    if (existingEvalIndex >= 0) report.evaluations[existingEvalIndex] = evalRow;
    else report.evaluations.push(evalRow);

    return {
      ok: true,
      teamId,
      playerId,
      pointsSpent: spend,
      scoutedOverall: revealed,
      schemeFit: insight.fit,
      fitLabel: insight.fitLabel,
      need: insight.needLabel,
      confidence,
      pointsRemaining: teamState.points,
      flags: { ...flags }
    };
  }

  lockDraftBoard({ teamId = this.controlledTeamId, playerIds = [] }) {
    const draft = this.league.pendingDraft;
    if (!draft) return { ok: false, error: "No active draft scouting cycle." };
    const state = this.ensureScoutingTeamState(teamId);
    const availableSet = new Set(draft.available.map((prospect) => prospect.id));
    const board = [...new Set(playerIds.filter((id) => availableSet.has(id)))].slice(0, 20);
    if (!board.length) return { ok: false, error: "No valid prospects in board submission." };
    state.board = board;
    state.locked = true;
    return { ok: true, teamId, locked: true, board };
  }

  getStandardElevationGame(teamId = this.controlledTeamId) {
    if (this.league.sportId && this.league.sportId !== 'football') return null;
    if (this.phase === 'regular-season') {
      const matchup = this.seasonSchedule?.find(row => row.week === this.currentWeek)?.games
        ?.find(game => [game.homeTeamId, game.awayTeamId].includes(teamId));
      return matchup ? standardElevationGame({ ...matchup, year: this.currentYear, week: this.currentWeek }) : null;
    }
    if (this.phase !== 'postseason' || !this.postseasonState) return null;
    const next = nextPostseasonGame(this.postseasonState, this.league);
    if (!next || ![next.homeTeamId, next.awayTeamId].includes(teamId)) return null;
    return standardElevationGame({ ...next, year: this.currentYear, seasonType: 'playoffs', week: 0,
      label: next.round === 'super-bowl' ? 'super-bowl' : `${next.conference.toLowerCase()}-${next.round}` });
  }

  previewPlayerElevation({ teamId = this.controlledTeamId, playerId, expectedGameId } = {}) {
    const game = this.getStandardElevationGame(teamId);
    const refuse = (reasonCode, error) => ({ ok: false, status: 409, reasonCode, error });
    if (!game) return refuse('ELEVATION_NO_SCHEDULED_GAME', 'This club has no game ready for elevation. Byes and offseason stages do not use elevations.');
    if (expectedGameId !== undefined && expectedGameId !== game.gameId)
      return refuse('ELEVATION_GAME_CHANGED', 'The scheduled game changed. Review the current elevation before confirming.');
    if (this.league.gameArchive?.some(row => row.gameId === game.gameId)
      || this.weekResultsCurrentSeason?.some(row => row.games?.some(result => result.gameId === game.gameId)))
      return refuse('ELEVATION_GAME_ALREADY_PLAYED', 'This scheduled game has already been played.');
    const player = this.getPlayerById(playerId);
    try {
      const result = previewStandardElevation({ league: this.league, player, teamId, game, capSpace: this.getTeamCapSummary(teamId).capSpace });
      if (!result.ok) return result;
      let compensation = { kind: 'regular-elevation-adjustment', minimumCents: result.elevation.payCents,
        maximumCents: result.elevation.payCents, additionalCapCents: result.elevation.capChargeCents };
      if (game.seasonType === 'playoffs') {
        const team = teamById(this.league, teamId), seed = this.postseasonState.seeds?.[team.conference]?.find(row => row.teamId === teamId)?.seed;
        if (!Number.isInteger(seed) || seed < 1 || seed > 7) return refuse('ELEVATION_POSTSEASON_SEEDS_REQUIRED', 'Current playoff qualification must be known before elevation.');
        const priorClubListGames = priorActiveInactiveGames({ league: this.league, player, teamId, year: game.year,
          gameId: game.gameId, postseasonState: this.postseasonState, thresholdRequired: ['conference', 'super-bowl'].includes(game.round) });
        const quote = won => postseasonElevationSalaryForSeason(game.year, { round: game.round, divisionWinner: seed <= 4, priorClubListGames, won });
        compensation = { kind: quote(false).kind, minimumCents: quote(false).amountCents, maximumCents: quote(true).amountCents,
          additionalCapCents: 0, priorClubListGames };
      }
      const cycle = player.standardElevations?.cycles?.[teamId] || 0;
      const uses = result.uses ?? (player.standardElevations?.games || []).filter(row => row.teamId === teamId
        && row.cycle === cycle && row.game.year === game.year && row.game.seasonType === 'regular').length;
      const remainingRegular = result.remainingRegular ?? Math.max(0, 3 - uses);
      return { ...result, teamId, playerId, playerName: player.name, game, compensation, uses, remainingRegular,
        remainingAfterDeclaration: Math.max(0, remainingRegular - (!result.unchanged && game.seasonType === 'regular' ? 1 : 0)) };
    } catch (error) {
      return { ok: false, status: error.status || 400, reasonCode: error.reasonCode || 'ELEVATION_ENTITLEMENT_INVALID', error: error.message };
    }
  }

  declarePlayerElevation(input = {}) {
    const preview = this.previewPlayerElevation(input);
    if (!preview.ok || preview.unchanged) return preview;
    const player = this.getPlayerById(preview.playerId);
    const result = declareStandardElevation({ league: this.league, player, teamId: preview.teamId, game: preview.game,
      capSpace: this.getTeamCapSummary(preview.teamId).capSpace });
    if (!result.ok || result.unchanged) return result;
    this.logTransaction({ type: 'standard-elevation', teamId: preview.teamId, playerId: player.id, playerName: player.name,
      details: { gameId: preview.game.gameId, week: preview.game.week, round: preview.game.round,
        capChargeCents: result.elevation.capChargeCents, remainingRegular: result.remainingRegular - (preview.game.seasonType === 'regular' ? 1 : 0) } });
    return { ...preview, ...result };
  }

  setPracticeSquad({ teamId, playerId, moveToPractice = true }) {
    const player = this.getPlayerById(playerId);
    if (player && (player.teamId !== teamId || player.status !== "active")) {
      return { ok: false, error: "Player not found on team." };
    }
    if (!player) return { ok: false, error: "Player not found on team." };

    const previousSlot = player.rosterSlot || "active";
    if (previousSlot === 'reserve') return { ok: false, reasonCode: 'RESERVE_ACTIVATION_REQUIRED', error: 'Activate the player through the reserve return process first.' };
    if (previousSlot === (moveToPractice ? "practice" : "active")) return { ok: true, teamId, playerId, rosterSlot: previousSlot, unchanged: true };
    let practiceEligibility = null;
    if (moveToPractice) {
      const eligibility = validatePracticeSquadAddition({ players: practicePlayers(this.league, teamId), player, settings: this.getLeagueSettings() });
      if (!eligibility.ok) return eligibility;
      practiceEligibility = eligibility;
      return { ok: false, reasonCode: 'PRACTICE_RELEASE_REQUIRED',
        error: 'Release the active player first. After any required waivers clear, sign a weekly practice contract from Free Agents.' };
    } else {
      if (activeRosterPlayers(this.league, teamId).length >= MAX_ACTIVE_ROSTER) {
        return { ok: false, error: "Active roster full (53)." };
      }
      const activation=activatePracticePlayer(this.league,player);
      if(!activation.ok) return activation;
    }

    this.statBook.reindexPlayers();
    recalculateAllTeamRatings(this.league);
    this.logTransaction({
      type: "practice-squad-move",
      teamId,
      playerId,
      playerName: player.name,
      details: {
        from: previousSlot,
        to: player.rosterSlot,
        practiceEligibility
      }
    });
    return { ok: true, teamId, playerId, rosterSlot: player.rosterSlot, practiceEligibility };
  }

  setPlayerDesignation({ teamId, playerId, designation, active = true, beginPractice = false, returnEligible = true }) {
    if (typeof active !== 'boolean' || typeof beginPractice !== 'boolean' || typeof returnEligible !== 'boolean')
      return { ok: false, reasonCode: 'RESERVE_OPTIONS_INVALID', error: 'Designation options require boolean values.' };
    const player = this.activePlayerOnTeam(playerId, teamId);
    if (!player) return { ok: false, error: "Player not found on team." };
    if (!["ir", "pup", "nfi", "ps-injured", "gameDayInactive"].includes(designation)) {
      return { ok: false, error: "Invalid designation." };
    }

    const isActive = active === true;

    if (designation !== 'gameDayInactive') {
      const elevationRefusal=standardElevationRosterRefusal(player);if(elevationRefusal)return elevationRefusal;
      const result = transitionReserveList(this.league, player, { ...reserveContextForSession(this), practiceSettings: this.getLeagueSettings() },
        { designation, active: isActive, beginPractice, returnEligible });
      if (!result.ok || result.unchanged) return result;
      this.refreshTeamDepthChart(teamId, { preserveOrder: teamId === this.controlledTeamId });
    } else {
      if (player.rosterSlot === 'reserve') return { ok: false, reasonCode: 'RESERVE_NOT_GAME_DAY_ACTIVE', error: 'A reserve player is already unavailable for games.' };
      if (!player.designations || typeof player.designations !== 'object')
        player.designations = { ir: false, pup: false, nfi: false, gameDayInactive: false };
      player.designations[designation] = isActive;
    }

    this.logTransaction({
      type: "designation",
      teamId,
      playerId,
      playerName: player.name,
      details: { designation, active: isActive, beginPractice, rosterSlot: player.rosterSlot }
    });
    return { ok: true, teamId, playerId, designations: player.designations };
  }

  getDepthChart(teamId = this.controlledTeamId) {
    ensureDepthCharts(this.league);
    return this.league.depthCharts[teamId] || {};
  }

  getDepthChartSnapShare(teamId = this.controlledTeamId, { includePlayers = true } = {}) {
    ensureDepthCharts(this.league);
    ensureDepthChartSnapShares(this.league);
    const chart = this.league.depthCharts[teamId] || {};
    const manualShares = this.league.depthChartSnapShares?.[teamId] || {};
    const playersById = new Map(
      teamPlayersAll(this.league, teamId).map((player) => [player.id, player])
    );
    const output = {};
    const usageProfile = buildTeamUsageProfile(teamById(this.league, teamId));
    for (const [position, ids] of Object.entries(chart)) {
      const orderedPlayers = ids.map((id) => playersById.get(id)).filter(Boolean);
      const shares = buildMeritAdjustedRoomShares({
        position,
        players: orderedPlayers,
        baseShares: usageProfile.sharesByPosition[position] || []
      });
      const roles = DEPTH_CHART_ROLE_NAMES[position] || [];
      const resolvedShares = resolveDepthChartRoomShares({
        position,
        playerIds: ids,
        baseShares: shares,
        manualSharesByPlayer: ["QB", "K", "P"].includes(position) ? {} : manualShares[position] || {}
      });
      output[position] = resolvedShares.map((row, index) => {
        const playerId = row.playerId;
        const player = playersById.get(playerId) || null;
        return {
          rank: index + 1,
          role: roles[index] || `${position}${index + 1}`,
          playerId,
          player: includePlayers ? player?.name || null : null,
          overall: includePlayers ? player?.overall || null : null,
          potential: includePlayers ? this.visiblePotential(player) || null : null,
          // Merit is shown to the viewer, so it reads the potential the viewer is
          // allowed to see. A rival club's true ceiling must not arrive through it.
          meritScore: includePlayers && player
            ? rotationMeritScore({ ...player, potential: this.visiblePotential(player) ?? player.overall })
            : null,
          available: includePlayers
            ? Boolean(
                player &&
                player.status === "active" &&
                (player.rosterSlot || "active") === "active" &&
                !player.designations?.ir &&
                !player.designations?.pup &&
                !player.designations?.nfi &&
                !player.designations?.gameDayInactive &&
                (!player.injury || player.injury.weeksRemaining <= 0) &&
                (player.suspensionWeeks || 0) <= 0
              )
            : null,
          snapShare: row.snapShare,
          defaultSnapShare: row.defaultSnapShare,
          manual: row.manual
        };
      });
    }
    return output;
  }

  setDepthChart({ teamId, position, playerIds, snapShares = null, recordDecision = false }) {
    if (!this.getTeamById(teamId)) return { ok: false, error: "Invalid team." };
    const team = teamById(this.league, teamId);
    const allowed = new Set(
      getRosterCandidates(this.league, teamId)
        .filter((player) => player.position === position)
        .map((player) => player.id)
    );
    const sanitized = (playerIds || []).filter((id) => allowed.has(id));
    if (!sanitized.length) return { ok: false, error: "No valid players for depth chart." };
    ensureDepthCharts(this.league);
    ensureDepthChartSnapShares(this.league);
    const previousFirst = this.league.depthCharts[teamId][position]?.[0];
    this.league.depthCharts[teamId][position] = sanitized;
    const orderedPlayers = sanitized
      .map((id) => teamPlayersAll(this.league, teamId).find((player) => player.id === id))
      .filter(Boolean);
    const defaultShares = buildMeritAdjustedRoomShares({
      position,
      players: orderedPlayers,
      baseShares: buildTeamUsageProfile(team).sharesByPosition[position] || []
    });
    const existingShares = this.league.depthChartSnapShares[teamId][position] || {};
    const sourceShares =
      ["QB", "K", "P"].includes(position)
        ? {}
        :
      snapShares && typeof snapShares === "object" && !Array.isArray(snapShares)
        ? snapShares
        : existingShares;
    const nextShares = {};
    for (const [index, playerId] of sanitized.entries()) {
      const rawShare = Number(sourceShares?.[playerId]);
      if (!Number.isFinite(rawShare)) continue;
      const share = Number(clamp(rawShare, 0, 1).toFixed(3));
      const defaultShare = Number((defaultShares[index] ?? 0.02).toFixed(3));
      if (Math.abs(share - defaultShare) < 0.001) continue;
      nextShares[playerId] = share;
    }
    this.league.depthChartSnapShares[teamId][position] = nextShares;
    const first = orderedPlayers[0];
    if (recordDecision && teamId === this.controlledTeamId && first && first.id !== previousFirst) {
      this.logTransaction({ type: "lineup-order", teamId, playerId: first.id, playerName: first.name, details: { position } });
    }
    return {
      ok: true,
      teamId,
      position,
      depthChart: sanitized,
      snapShare: this.getDepthChartSnapShare(teamId, { includePlayers: false })[position] || []
    };
  }

  signPracticeFreeAgent({ teamId, playerId, weeklySalary = null, deferReindex = false }) {
    if (!this.getTeamById(teamId)) return { ok: false, error: 'Invalid team.' };
    if (!this.getChallengeRestrictions(teamId).allowUserFreeAgency) return { ok: false,
      reasonCode: 'challenge-free-agency', error: 'This challenge mode disables user free-agent signings.' };
    const player = this.getPlayerById(playerId);
    if (!player || player.status !== 'active' || player.teamId !== 'FA') return { ok: false,
      reasonCode: 'PRACTICE_FREE_AGENT_REQUIRED', error: 'Practice contracts require a free agent. Players awaiting waivers must clear first.' };
    const eligible = validatePracticeSquadAddition({ players: practicePlayers(this.league, teamId), player, settings: this.getLeagueSettings() });
    if (!eligible.ok) return eligible;
    if (this.phase !== 'regular-season' && !(this.phase === 'offseason' && this.league.offseasonPipeline?.stage === 'camp-cuts')) return { ok: false,
      reasonCode: 'PRACTICE_SIGNING_WINDOW', error: 'Practice signing opens after camp cuts and during the regular season.' };
    if (teamId === this.controlledTeamId && player.overall >= PREMIUM_FA_OVERALL) return { ok: false,
      reasonCode: 'market-pursuit', error: `${player.name} is pursuing active-roster offers. Submit an active contract offer in Free Agents.` };
    let contract;
    try { contract = buildPracticeContract(player, { year: financialYearForLeague(this.league),
      startWeek: this.phase === 'regular-season' ? this.currentWeek : 1, weeklySalary }); }
    catch(error) { return { ok: false, reasonCode: 'PRACTICE_PAY_INVALID', error: error.message }; }
    if (this.getTeamCapSummary(teamId).capSpace < contract.capHit) return { ok: false,
      reasonCode: 'PRACTICE_SIGNING_CAP', error: 'Insufficient cap space for the remaining weekly practice salary.' };
    player.teamId = teamId;
    player.rosterSlot = 'practice';
    player.contract = contract;
    recordElevationPracticeRejoin(player,{teamId});
    if (!deferReindex) {
      recalculateAllTeamRatings(this.league);this.statBook.reindexPlayers();this.rebuildLookupIndexes();
    }
    this.logTransaction({ type: 'practice-signing', teamId, playerId, playerName: player.name,
      details: { weeklySalary: contract.weeklySalary, startWeek: contract.startWeek,
        regularWeeks: contract.regularWeeks, capHit: contract.capHit, eligibilityGroup: contract.eligibilityGroup } });
    return { ok: true, teamId, playerId, rosterSlot: 'practice', contract };
  }

  signFreeAgent({ teamId, playerId, deferReindex = false, rosterSlot = 'active', weeklySalary = null }) {
    if (rosterSlot === 'practice') return this.signPracticeFreeAgent({ teamId, playerId, weeklySalary, deferReindex });
    if (rosterSlot !== 'active') return { ok: false, error: 'Invalid signing roster slot.' };
    if (!this.getTeamById(teamId)) return { ok: false, error: "Invalid team." };
    const restrictions = this.getChallengeRestrictions(teamId);
    if (!restrictions.allowUserFreeAgency) {
      return { ok: false, error: "This challenge mode disables user free-agent signings.", reasonCode: "challenge-free-agency" };
    }
    const player = this.getPlayerById(playerId);
    if (player && (player.status !== "active" || (player.teamId !== "FA" && player.teamId !== "WAIVER"))) {
      return { ok: false, error: "Free agent not found." };
    }
    if (!player) return { ok: false, error: "Free agent not found." };
    if (
      teamId === this.controlledTeamId &&
      // S67: the offseason window is the market's busiest moment; before it
      // existed this gate only had to cover the regular season.
      (this.phase === "regular-season" || this.isFreeAgencyWindowOpen()) &&
      player.teamId === "FA" &&
      (player.overall || 0) >= PREMIUM_FA_OVERALL
    ) {
      return {
        ok: false,
        reasonCode: "market-pursuit",
        error: `${player.name} is weighing market offers — submit a bid and win the week's resolution.`
      };
    }
    if (activeRosterPlayers(this.league, teamId).length >= MAX_ACTIVE_ROSTER) {
      return { ok: false, error: "Active roster full (53)." };
    }
    const contract = veteranContract(player.overall, this.rng, contractMarketOptions(this.league, player));
    if (this.getTeamCapSummary(teamId).capSpace < contract.capHit) {
      return { ok: false, error: "Insufficient cap space." };
    }
    const previousTeam = player.teamId;
    player.teamId = teamId;
    player.contract = contract;
    player.rosterSlot = "active";
    recordPermanentElevationActivation(player,{teamId,year:financialYearForLeague(this.league)});
    this.league.waiverWire = this.league.waiverWire.filter((entry) => entry.playerId !== playerId);
    if (!deferReindex) {
      recalculateAllTeamRatings(this.league);
      this.statBook.reindexPlayers();
      this.rebuildLookupIndexes();
    }
    this.logTransaction({
      type: "signing",
      teamId,
      playerId,
      playerName: player.name,
      details: {
        from: previousTeam,
        capHit: contract.capHit,
        yearsRemaining: contract.yearsRemaining
      }
    });
    this.registerFreeAgencyMove({
      teamId,
      direction: "gains",
      playerId,
      value: Math.round(contract.salary / 220_000)
    });
    return { ok: true, teamId, playerId };
  }

  releasePlayer({ teamId, playerId, june1 = false, toWaivers = this.phase === "regular-season", deferReindex = false }) {
    const player = this.getPlayerById(playerId);
    if (player && (player.teamId !== teamId || player.status !== "active")) {
      return { ok: false, error: "Player not found on team." };
    }
    if (!player) return { ok: false, error: "Player not found on team." };
    const injuryPayRefusal=elevationInjuryReleaseRefusal(player);if(injuryPayRefusal)return injuryPayRefusal;
    const elevationRefusal=standardElevationRosterRefusal(player);if(elevationRefusal)return elevationRefusal;
    if (player.contract?.kind === 'weekly-practice-contract-v1') toWaivers = false;
    const capLedger = this.league.capLedger[teamId] || {
      rollover: 0,
      deadCapCurrentYear: 0,
      deadCapNextYear: 0
    };
    const deadCap = computeReleaseDeadCap(player.contract, { june1 });
    recordElevationActiveRelease(player,{teamId});
    if(player.contract?.kind==='weekly-practice-contract-v1') {
      player.practiceContractHistory||=[];
      player.practiceContractHistory.push(structuredClone(player.contract));
    }
    capLedger.deadCapCurrentYear += deadCap.currentYearDeadCap;
    capLedger.deadCapNextYear += deadCap.nextYearDeadCap;
    this.league.capLedger[teamId] = capLedger;

    player.contract = normalizeContract({
      salary: 0,
      yearsRemaining: 0,
      capHit: 0,
      baseSalary: 0,
      signingBonus: 0,
      guaranteed: 0,
      deadCapRemaining: 0
    });

    if (toWaivers) {
      const claimWindow = Number(this.getLeagueSettings().waiverClaimWindowWeeks || 1);
      player.teamId = "WAIVER";
      this.league.waiverWire.push({
        playerId: player.id,
        releasedBy: teamId,
        year: this.currentYear,
        week: this.currentWeek,
        expiresWeek: this.currentWeek + claimWindow
      });
    } else {
      player.teamId = "FA";
    }
    player.rosterSlot = "active";

    if (!deferReindex) {
      recalculateAllTeamRatings(this.league);
      this.statBook.reindexPlayers();
      this.rebuildLookupIndexes();
    }
    this.logTransaction({
      type: "release",
      teamId,
      playerId,
      playerName: player.name,
      details: {
        june1,
        toWaivers,
        destination: player.teamId,
        deadCapCurrentYear: deadCap.currentYearDeadCap,
        deadCapNextYear: deadCap.nextYearDeadCap
      }
    });
    if (!toWaivers) {
      this.registerFreeAgencyMove({
        teamId,
        direction: "losses",
        playerId,
        value: Math.round((deadCap.currentYearDeadCap + deadCap.nextYearDeadCap) / 220_000)
      });
    }
    return { ok: true, teamId, playerId, deadCap };
  }

  claimWaiver({ teamId, playerId }) {
    if (!this.getTeamById(teamId)) return { ok: false, error: "Invalid team." };
    const restrictions = this.getChallengeRestrictions(teamId);
    if (!restrictions.allowUserFreeAgency) {
      return { ok: false, error: "This challenge mode disables user waiver claims.", reasonCode: "challenge-free-agency" };
    }
    if (!this.league.waiverWire.some((entry) => entry.playerId === playerId)) {
      return { ok: false, error: "Player is not on waiver wire." };
    }
    if (activeRosterPlayers(this.league, teamId).length >= MAX_ACTIVE_ROSTER) {
      return { ok: false, error: "Active roster full (53)." };
    }
    this.league.pendingWaiverClaims.push({
      playerId,
      teamId,
      year: this.currentYear,
      week: this.currentWeek
    });
    const player = this.getPlayerById(playerId);
    this.logTransaction({
      type: "waiver-claim",
      teamId,
      playerId,
      playerName: player?.name || null,
      details: { status: "submitted" }
    });
    return { ok: true, teamId, playerId };
  }

  processWaivers() {
    const priority = waiverPriority(this.league);
    const priorityIndex = Object.fromEntries(priority.map((teamId, idx) => [teamId, idx]));
    const resolved = new Set();
    const claims = this.league.pendingWaiverClaims
      .slice()
      .sort((a, b) => (priorityIndex[a.teamId] || 99) - (priorityIndex[b.teamId] || 99));

    for (const claim of claims) {
      if (resolved.has(claim.playerId)) continue;
      const player = this.getPlayerById(claim.playerId);
      if (!player || player.teamId !== "WAIVER") continue;
      if (activeRosterPlayers(this.league, claim.teamId).length >= MAX_ACTIVE_ROSTER) continue;
      const offerContract = veteranContract(player.overall, this.rng, contractMarketOptions(this.league, player));
      if (this.getTeamCapSummary(claim.teamId).capSpace < offerContract.capHit) continue;
      player.teamId = claim.teamId;
      player.contract = offerContract;
      player.rosterSlot = "active";
      recordPermanentElevationActivation(player,{teamId:claim.teamId,year:financialYearForLeague(this.league)});
      this.logTransaction({
        type: "waiver-award",
        teamId: claim.teamId,
        playerId: player.id,
        playerName: player.name,
        details: {
          capHit: offerContract.capHit,
          yearsRemaining: offerContract.yearsRemaining
        }
      });
      this.registerFreeAgencyMove({
        teamId: claim.teamId,
        direction: "gains",
        playerId: player.id,
        value: Math.round(offerContract.salary / 300_000)
      });
      resolved.add(claim.playerId);
    }

    this.league.waiverWire = this.league.waiverWire.filter((entry) => {
      const player = this.getPlayerById(entry.playerId);
      if (!player) return false;
      if (player.teamId !== "WAIVER") return false;
      if (entry.expiresWeek < this.currentWeek) {
        player.teamId = "FA";
        return false;
      }
      return true;
    });
    this.league.pendingWaiverClaims = [];
    this.rebuildLookupIndexes();
  }

  evaluateTradePackage(input) {
    return this.services.trades.evaluate(input);
  }

  tradePlayers(input) {
    return this.services.trades.commit(input);
  }

  listExpiringContracts(teamId = this.controlledTeamId) {
    return teamPlayersAll(this.league, teamId)
      .filter((player) => normalizeContract(player.contract).yearsRemaining <= 1)
      .map((player) => ({
        id: player.id,
        name: player.name,
        pos: player.position,
        overall: player.overall,
        potential: this.visiblePotential(player),
        contract: normalizeContract(player.contract)
      }));
  }

  listFranchiseTagCandidates(teamId = this.controlledTeamId) {
    return teamPlayersAll(this.league, teamId)
      .filter((player) => {
        const contract = normalizeContract(player.contract);
        return contract.yearsRemaining <= 1 && contract.franchiseTagYear !== this.currentYear;
      })
      .map((player) => {
        const contract = normalizeContract(player.contract);
        const projectedCapHit = Math.max(contract.salary * 1.2, contract.capHit * 1.35, 18_000_000);
        return {
          id: player.id,
          name: player.name,
          pos: player.position,
          overall: player.overall,
          potential: this.visiblePotential(player),
          contract,
          projectedCapHit: Math.round(projectedCapHit),
          capDelta: Math.round(projectedCapHit - contract.capHit)
        };
      })
      .sort((a, b) => b.overall - a.overall || a.capDelta - b.capDelta);
  }

  listFifthYearOptionCandidates(teamId = this.controlledTeamId) {
    return teamPlayersAll(this.league, teamId)
      .filter((player) => {
        const contract = normalizeContract(player.contract);
        return player.experience >= 3 && player.experience <= 5 && contract.yearsRemaining <= 2 && !contract.optionYear;
      })
      .map((player) => {
        const contract = normalizeContract(player.contract);
        const projectedCapHit = Math.max(contract.salary * 1.15, contract.capHit * 1.2, 7_500_000);
        return {
          id: player.id,
          name: player.name,
          pos: player.position,
          overall: player.overall,
          potential: this.visiblePotential(player),
          experience: player.experience,
          contract,
          projectedCapHit: Math.round(projectedCapHit),
          capDelta: Math.round(projectedCapHit - contract.capHit)
        };
      })
      .sort((a, b) => b.overall - a.overall || a.capDelta - b.capDelta);
  }

  getNegotiationDemand({ teamId, playerId }) {
    const player = this.activePlayerOnTeam(playerId, teamId);
    if (!player) return { ok: false, error: "Player not found on team." };
    const contract = normalizeContract(player.contract);
    const baseSalary = Math.max(850_000, Math.round(player.overall * player.overall * 510));
    const leverage =
      player.developmentTrait === "Superstar" ? 1.28 : player.developmentTrait === "Hidden Development" ? 1.14 : 1;
    const ageCurve = player.age <= 27 ? 1.08 : player.age <= 31 ? 1 : 0.92;
    const team = teamById(this.league, teamId);
    const modifiers = teamWorldStateModifiers(team, team ? teamPlayersAll(this.league, teamId) : []);
    const transactionProfile = teamTransactionAiProfile(team, team ? teamPlayersAll(this.league, teamId) : []);
    const demandMultiplier = this.getLeagueSettings().contractDemandMultiplier || 1;
    const years = clamp(
      contract.yearsRemaining <= 1
        ? player.age <= 25
          ? 5
          : player.age <= 29
            ? 4
            : 3
        : Math.max(1, Math.min(4, contract.yearsRemaining + (player.age <= 27 ? 1 : 0))),
      1,
      5
    );
    const baseAgentSalary = Math.round(
      Math.max(baseSalary, contract.salary * 1.04) *
        leverage *
        ageCurve *
        demandMultiplier *
        (1 - modifiers.negotiationLeverageDelta - transactionProfile.extensionFriendliness)
    );
    const guaranteedPct = clamp(0.36 + (player.overall - 70) / 160 + (leverage - 1) * 0.4, 0.32, 0.82);
    const agent = ensureContractAgent(player, {
      currentYear: this.currentYear,
      baseSalary: baseAgentSalary,
      baseYears: years,
      guaranteed: Math.round(baseAgentSalary * guaranteedPct),
      capHardLimit: this.getTeamCapSummary(teamId).salaryCap
    });
    const salary = agent.currentDemand;
    const guaranteed = Math.round(salary * guaranteedPct);
    return {
      ok: true,
      demand: {
        years,
        salary,
        guaranteed,
        guaranteedPct: Number(guaranteedPct.toFixed(3)),
        askCapHit: Math.round(salary * (0.85 + (1 - guaranteedPct) * 0.2))
      },
      agent: agentSummary(player)
    };
  }

  listNegotiationTargets(teamId = this.controlledTeamId) {
    return this.listExpiringContracts(teamId)
      .map((player) => {
        const demand = this.getNegotiationDemand({ teamId, playerId: player.id });
        return {
          ...player,
          demand: demand.ok ? demand.demand : null,
          agent: demand.ok ? demand.agent : null
        };
      })
      .sort((a, b) => b.overall - a.overall);
  }

  adjustNegotiationSentiment(player, { morale = 0, motivation = 0 }) {
    if (!player) return;
    player.morale = clamp((player.morale || 72) + morale, 35, 99);
    player.motivation = clamp((player.motivation || 72) + motivation, 35, 99);
  }

  negotiateAndSign({ teamId, playerId, years = null, salary = null }) {
    const demandPayload = this.getNegotiationDemand({ teamId, playerId });
    if (!demandPayload.ok) return demandPayload;
    const demand = demandPayload.demand;
    const offerYears = clamp(Number(years ?? demand.years), 1, 5);
    const offerSalary = Math.max(850_000, Math.round(Number(salary ?? demand.salary)));
    const player = this.activePlayerOnTeam(playerId, teamId);
    if (!player) return { ok: false, error: "Player not found on team." };

    const agentResult = evaluateCanonicalAgentOffer(player, offerSalary, offerYears);
    if (agentResult.status === "walked") {
      this.adjustNegotiationSentiment(player, { morale: -4, motivation: -3 });
      this.logTransaction({
        type: "negotiation",
        teamId,
        playerId,
        playerName: player.name,
        details: {
          outcome: "walked",
          offerYears,
          offerSalary,
          askYears: demand.years,
          askSalary: demand.salary,
          morale: player.morale,
          motivation: player.motivation
        }
      });
      return { ok: false, error: agentResult.message, agent: agentSummary(player) };
    }

    if (agentResult.status === "counter") {
      const counterYears = clamp(agentResult.counterYears, 1, 5);
      const counterSalary = Math.max(850_000, Math.round(agentResult.counterDemand));
      this.adjustNegotiationSentiment(player, { morale: -1, motivation: 1 });
      this.logTransaction({
        type: "negotiation",
        teamId,
        playerId,
        playerName: player.name,
        details: {
          outcome: "countered",
          offerYears,
          offerSalary,
          counterYears,
          counterSalary,
          morale: player.morale,
          motivation: player.motivation
        }
      });
      return {
        ok: true,
        countered: true,
        teamId,
        playerId,
        demand,
        counterOffer: {
          years: counterYears,
          salary: counterSalary,
          askCapHit: Math.round(counterSalary * 0.9)
        },
        agent: agentSummary(player),
        morale: player.morale,
        motivation: player.motivation
      };
    }

    // S101 — `resignPlayer` is the cap authority. A third fallback branch used to
    // catch its refusal and write `player.contract` BY HAND, keeping the old
    // capHit and returning `ok: true`: a capped-out club could extend every
    // expiring player, forever, for free, which quietly no-opped the cap-pressure
    // work the Command Center escalates. The cap is now allowed to refuse.
    //
    // The surviving fallback is a legitimate smaller offer, but the client
    // reported a flat "accepted the offer" for it, so a player who offered
    // 4y/$25M was told yes and got 3y/$14.7M. The applied terms are returned so
    // the one surface that reports a negotiation can state what was signed.
    let appliedYears = offerYears;
    let appliedSalary = offerSalary;
    let adjustedReason = null;

    let result = this.resignPlayer({ teamId, playerId, years: offerYears, salary: offerSalary });
    if (!result.ok && String(result.error || "").toLowerCase().includes("cap")) {
      const currentCapHit = normalizeContract(player.contract).capHit;
      const capRoom = this.getTeamCapSummary(teamId).capSpace + currentCapHit;
      const fallbackSalary = Math.max(850_000, Math.min(offerSalary, Math.round(capRoom * 0.92)));
      const fallbackYears = clamp(Math.max(offerYears, 2), 1, 5);
      const fallback = this.resignPlayer({ teamId, playerId, years: fallbackYears, salary: fallbackSalary });
      if (fallback.ok) {
        result = fallback;
        appliedYears = fallbackYears;
        appliedSalary = fallbackSalary;
        adjustedReason = "cap-room";
      } else {
        return {
          ok: false,
          reasonCode: "cap-blocked",
          error: fallback.error || result.error,
          teamId,
          playerId,
          demand,
          agent: agentSummary(player)
        };
      }
    }
    if (!result.ok) return result;
    recordCanonicalAgentAcceptance(player, result.contract);
    this.adjustNegotiationSentiment(player, { morale: 3, motivation: 2 });
    this.logTransaction({
      type: "negotiation",
      teamId,
      playerId,
      playerName: player.name,
      details: {
        outcome: "accepted",
        offerYears,
        offerSalary,
        appliedYears,
        appliedSalary,
        adjustedReason,
        morale: player.morale,
        motivation: player.motivation
      }
    });
    this.logNews(`${player.name} agreed to an extension with ${teamId}`, {
      teamId,
      playerId,
      years: appliedYears,
      salary: appliedSalary
    });
    return {
      ok: true,
      teamId,
      playerId,
      contract: result.contract,
      appliedYears,
      appliedSalary,
      adjustedReason,
      demand,
      agent: agentSummary(player),
      morale: player.morale,
      motivation: player.motivation
    };
  }

  resignPlayer({ teamId, playerId, years = 3, salary = null }) {
    if (!Number.isInteger(Number(years)) || Number(years) < 1 || Number(years) > CONTRACT_RULES.maxYears
      || (salary !== null && (salary === '' || !Number.isFinite(Number(salary)) || Number(salary) <= 0))) {
      return { ok: false, error: 'Contract requires an integer term of 1–5 years and a finite positive salary.' };
    }
    const player = this.activePlayerOnTeam(playerId, teamId);
    if (!player) return { ok: false, error: "Player not found on team." };
    if (player.contract?.kind === 'weekly-practice-contract-v1') {
      return { ok: false, reasonCode: 'practice-contract-requires-activation', error: 'Promote this practice player before negotiating an active contract.' };
    }
    const previousContract = normalizeContract(player.contract);
    const quoteRng = new this.rng.constructor(this.rng.seed);
    const contract = buildContract({
      overall: player.overall,
      years: clamp(Number(years), 1, 5),
      salary: salary == null ? undefined : Number(salary),
      minSalary: CONTRACT_RULES.minSalary,
      ...contractMarketOptions(this.league, player),
      rng: quoteRng
    });
    if (previousContract.practiceEarnedCharge) {
      contract.practiceEarnedCharge = previousContract.practiceEarnedCharge;
      contract.capHit += previousContract.practiceEarnedCharge;
    }
    if (this.getTeamCapSummary(teamId).capSpace + previousContract.capHit < contract.capHit) {
      return { ok: false, error: "Insufficient cap space." };
    }
    this.rng.seed = quoteRng.seed;
    player.contract = contract;
    this.statBook.reindexPlayers();
    this.logTransaction({
      type: "re-sign",
      teamId,
      playerId,
      playerName: player.name,
      details: {
        yearsRemaining: contract.yearsRemaining,
        capHit: contract.capHit,
        salary: contract.salary
      }
    });
    return { ok: true, teamId, playerId, contract };
  }

  restructurePlayerContract({ teamId, playerId }) {
    const player = this.activePlayerOnTeam(playerId, teamId);
    if (!player) return { ok: false, error: "Player not found on team." };
    const oldContract = normalizeContract(player.contract);
    player.contract = restructureContract(player.contract, this.rng, { minBaseSalary: contractBaseMinimum(contractMarketOptions(this.league, player), player.contract.yearsRemaining) });
    this.logTransaction({
      type: "restructure",
      teamId,
      playerId,
      playerName: player.name,
      details: {
        capHitBefore: oldContract.capHit,
        capHitAfter: player.contract.capHit,
        yearsRemaining: player.contract.yearsRemaining
      }
    });
    return { ok: true, teamId, playerId, contract: player.contract };
  }

  applyFranchiseTagToPlayer({ teamId, playerId, salary = null }) {
    const player = this.activePlayerOnTeam(playerId, teamId);
    if (!player) return { ok: false, error: "Player not found on team." };
    const eligible = this.listFranchiseTagCandidates(teamId).some((candidate) => candidate.id === playerId);
    if (!eligible) {
      return { ok: false, error: "Franchise tag can only be applied to expiring contracts." };
    }
    const alreadyTaggedTeam = this.league.players.some(
      (entry) =>
        entry.teamId === teamId &&
        entry.id !== playerId &&
        normalizeContract(entry.contract).franchiseTagYear === this.currentYear
    );
    if (alreadyTaggedTeam) return { ok: false, error: "Team has already used its franchise tag this season." };
    const tagged = applyFranchiseTag(player.contract, { year: this.currentYear, salary });
    if (this.getTeamCapSummary(teamId).capSpace + normalizeContract(player.contract).capHit < tagged.capHit) {
      return { ok: false, error: "Insufficient cap space for franchise tag." };
    }
    player.contract = tagged;
    this.logTransaction({
      type: "franchise-tag",
      teamId,
      playerId,
      playerName: player.name,
      details: { capHit: tagged.capHit }
    });
    return { ok: true, teamId, playerId, contract: tagged };
  }

  applyFifthYearOptionToPlayer({ teamId, playerId, salary = null }) {
    const player = this.activePlayerOnTeam(playerId, teamId);
    if (!player) return { ok: false, error: "Player not found on team." };
    const eligible = this.listFifthYearOptionCandidates(teamId).some((candidate) => candidate.id === playerId);
    if (!eligible) {
      return { ok: false, error: "Fifth-year option is only valid for eligible rookie-scale players." };
    }
    const original = normalizeContract(player.contract);
    const updated = applyFifthYearOption(original, { salary });
    if (this.getTeamCapSummary(teamId).capSpace + original.capHit < updated.capHit) {
      return { ok: false, error: "Insufficient cap space for option year." };
    }
    player.contract = updated;
    this.logTransaction({
      type: "fifth-year-option",
      teamId,
      playerId,
      playerName: player.name,
      details: { capHit: updated.capHit, yearsRemaining: updated.yearsRemaining }
    });
    return { ok: true, teamId, playerId, contract: updated };
  }
  decrementAvailability({deferAdmittedPay=false}={}) {
    const modifierCache = new Map();
    const recoveryModifiers = (teamId) => {
      if (modifierCache.has(teamId)) return modifierCache.get(teamId);
      const team = teamById(this.league, teamId);
      const modifiers = teamWorldStateModifiers(team, team ? teamPlayersAll(this.league, teamId) : []);
      modifierCache.set(teamId, modifiers);
      return modifiers;
    };
    const scheduledFootballWeek=(this.league.sportId||'football')==='football'
      &&this.currentYear>=2023&&this.phase==='regular-season'&&this.seasonSchedule[this.currentWeek-1];
    const recovery = scheduledFootballWeek
      ?applyRegularMedicalRecovery(this.league,{year:this.currentYear,week:this.currentWeek,getTeamModifiers:recoveryModifiers,deferAdmittedPay})
      :advanceInjuryRecovery(this.league,{getTeamModifiers:recoveryModifiers});
    for(const receipt of recovery.receipts){
        if (!Array.isArray(this.league.rehabReceipts)) this.league.rehabReceipts = [];
        const stamped = { ...receipt, year: this.currentYear, week: this.currentWeek };
        this.league.rehabReceipts.unshift(stamped);
        this.league.rehabReceipts = this.league.rehabReceipts.slice(0, 80);
        this.appendEvent("rehab-complete", stamped);
        reportRehabClearance(this.league, stamped, this.currentYear, this.currentWeek);
    }
    const recoveredPlayerIds = new Set(recovery.receipts.map((entry) => entry.playerId));
    for (const player of this.league.players) {
      if (!player.injury && Number(player.reinjuryRisk || 0) > 0 && !recoveredPlayerIds.has(player.id)) {
        const modifiers = recoveryModifiers(player.teamId);
        player.reinjuryRisk = clamp(player.reinjuryRisk - (0.02 + modifiers.extraRecoveryWeeks * 0.01), 0, 0.55);
      }
    }
    return recovery;
  }

  postseasonRecoveryOptions() {
    const cache = new Map();
    return {
      excludeElevationTeamIds: [this.controlledTeamId],
      getTeamModifiers: teamId => {
        if (!cache.has(teamId)) {
          const team = teamById(this.league, teamId);
          cache.set(teamId, teamWorldStateModifiers(team, team ? teamPlayersAll(this.league, teamId) : []));
        }
        return cache.get(teamId);
      },
      onRecovered: stamped => {
        this.league.rehabReceipts ||= [];
        this.league.rehabReceipts.unshift(stamped);
        this.league.rehabReceipts = this.league.rehabReceipts.slice(0, 80);
        this.appendEvent('rehab-complete', stamped);
        reportRehabClearance(this.league, stamped, stamped.year, stamped.week);
      }
    };
  }

  // S133: an offseason body programme for one of the club's own players. It is
  // stored on the player and applied once, at the next offseason progression.
  setBodyProgram({ teamId = this.controlledTeamId, playerId, program }) {
    const player = this.getPlayerById(playerId);
    if (!player || player.teamId !== teamId) return { ok: false, error: "Player not found on that team." };
    const result = setPlayerBodyProgram(player, program);
    if (!result.ok) return result;
    const receipt = { type: "body-program", teamId, playerId, playerName: player.name, program: result.program, label: result.policy.label, summary: result.policy.summary, year: this.currentYear, week: this.currentWeek };
    this.logTransaction({ type: "body-program", teamId, playerId, playerName: player.name, details: receipt });
    return { ...result, receipt };
  }

  setRehabPlan({ teamId = this.controlledTeamId, playerId, plan }) {
    const player = this.getPlayerById(playerId);
    if (!player || player.teamId !== teamId) return { ok: false, error: "Injured player not found on that team." };
    const result = setPlayerRehabPlan(player, plan);
    if (!result.ok) return result;
    const receipt = {
      type: "rehab-plan",
      teamId,
      playerId,
      playerName: player.name,
      plan: result.plan,
      label: result.policy.label,
      summary: result.policy.summary,
      year: this.currentYear,
      week: this.currentWeek
    };
    this.logTransaction({ type: "rehab-plan", teamId, playerId, playerName: player.name, details: receipt });
    this.appendEvent("rehab-plan", receipt);
    return { ...result, receipt };
  }

  runStaffAndStrategyRefresh() {
    const era = this.getEraProfile();
    for (const team of this.league.teams) {
      if (!team.staff || !team.staff.headCoach) team.staff = buildStaffProfile(this.rng, team.staff, { nameSeedKey: staffSeedKey(this.league, team.id) });
      applyStaffToCoaching(team);
      const roster = teamPlayersAll(this.league, team.id);
      team.scheme.passRate = Number(clamp((team.scheme?.passRate || 0.54) + era.passRateDelta * 0.02, 0.34, 0.72).toFixed(2));
      for (const player of roster) player.schemeFit = computeSchemeFit(player, team);
      const openingStrategy = team.openingContractStrategy;
      team.strategyProfile = openingStrategy && this.currentYear <= Number(openingStrategy.activeThroughYear)
        ? openingStrategy.profile
        : computeTeamStrategyProfile(team, roster);
      team.chemistry = computeTeamChemistry(roster, team);
      team.schemeIdentity = schemeIdentityLabel(team);
      team.cultureProfile = cultureIdentity(team, roster);
      team.weeklyPlan = this.buildWeeklyPlan(team.id);
      team.offenseRating = clamp(Math.round((team.offenseRating || 70) + era.offenseBoost * 0.1), 45, 99);
    }
  }

  /**
   * S101 — the offseason pipeline calls this twice, once at the `retirements`
   * stage and again at `coaching-carousel`, so every coaching contract burned two
   * years per offseason: a head coach hired on a 2-year deal (the engine issues
   * `rng.int(2, 5)`) was gone after one. Measured league-wide head-coach turnover
   * was ~29%/yr with a 22-of-32 spike in year two as the whole 2-year cohort
   * cleared at once, which makes a club's staff annual noise rather than the
   * multi-year identity the coaching-tree narrative is built on.
   *
   * Its three neighbours in the same pipeline — `runRosterYearRollover`,
   * `runRetentionWindow` and `runFreeAgencyWindow` — are all guarded against the
   * repeated call. This one simply was not; the omission reads as an oversight,
   * so it is guarded the same way rather than by removing a call site.
   */
  processStaffLifecycle() {
    const pipeline = this.getOffseasonPipeline();
    if (pipeline.staffLifecycleYear === this.currentYear) {
      return { expired: [], firedHeadCoachIds: [], alreadyRun: true };
    }
    const result = this.services.coaching.processLifecycle({
      createStaffProfile: (team, staffKey) =>
        buildStaffProfile(this.rng, null, {
          // A replacement hire is a new person: key the name on the vacancy
          // being filled (team, role, year) so it is distinct from the coach
          // who just left and stable across a replay of the same offseason.
          nameSeedKey: `${staffSeedKey(this.league, team?.id)}|hire|${this.currentYear}|${staffKey || ""}`
        }),
      applyStaffToCoaching,
      logNews: (headline, details) => this.logNews(headline, details)
    });
    pipeline.staffLifecycleYear = this.currentYear;
    return result;
  }

  gameDressedPlayers(game, teamId) {
    const side = game.homeTeamId === teamId ? "home" : "away";
    const ids = game.boxScore?.gameDayRosters?.[side]?.playerIds;
    if (!Array.isArray(ids)) return getTeamPlayers(this.league, teamId);
    const selected = new Set(ids);
    return this.league.players.filter(p => p.teamId === teamId && selected.has(p.id));
  }

  generateWeekEvents(weekResult) {
    const injuries = [];
    const suspensions = [];
    const settings = this.getLeagueSettings();
    for (const game of weekResult.games) {
      for (const teamId of [game.homeTeamId, game.awayTeamId]) {
        const roster = this.gameDressedPlayers(game, teamId);
        if (!roster.length) continue;

        const injuryRolls = this.rng.int(0, 2);
      for (let i = 0; i < injuryRolls; i += 1) {
          if (!settings.allowInjuries) continue;
          const team = teamById(this.league, teamId);
          const modifiers = teamWorldStateModifiers(team, roster);
          const rehabBoost = (team?.owner?.facilities?.rehab || 72) - 72;
          const injuryBase = 0.24 * settings.injuryRateMultiplier + this.getEraProfile().injuryDelta;
          if (!this.rng.chance(clamp(injuryBase - rehabBoost * 0.0012 + modifiers.injuryChanceDelta, 0.03, 0.65))) continue;
          const player = this.rng.pick(roster);
          if (player.injury) continue;
          const reinjuryBias = Number(player.reinjuryRisk || 0);
          const severity = this.rng.weightedPick({
            minor: clamp(0.63 - reinjuryBias * 0.2, 0.2, 0.8),
            moderate: clamp(0.3 + reinjuryBias * 0.12, 0.1, 0.6),
            major: clamp(0.07 + reinjuryBias * 0.08, 0.03, 0.32)
          });
          const weeks =
            severity === "minor"
              ? this.rng.int(1, 2)
              : severity === "moderate"
                ? this.rng.int(3, 6)
                : this.rng.int(7, 16);
          const bodyPart = randomInjuryType(this.rng);
          const reinjuryRisk = clamp(
            (player.injury?.reinjuryRisk || 0) +
              (severity === "major" ? 0.2 : severity === "moderate" ? 0.11 : 0.06),
            0.02,
            0.55
          );
          player.injury = {
            type: bodyPart,
            bodyPart,
            severity,
            weeksRemaining: weeks,
            startedWeek: this.currentWeek,
            year: this.currentYear,
            reinjuryRisk
          };
          player.reinjuryRisk = reinjuryRisk;
          recordDevelopmentInjury(player, player.injury);
          recordElevationFootballInjury(player,{gameId:game.gameId});
          injuries.push({
            playerId: player.id,
            player: player.name,
            teamId,
            position: player.position,
            injury: player.injury
          });
          if (player.injury.severity === "major") {
            this.logNews(`Major injury: ${player.name} (${teamId})`, {
              teamId,
              playerId: player.id,
              severity: player.injury.severity,
              type: player.injury.type
            });
          }
        }

        if (this.rng.chance(0.012)) {
          const player = this.rng.pick(roster);
          const weeks = this.rng.int(1, 4);
          player.suspensionWeeks = Math.max(player.suspensionWeeks || 0, weeks);
          suspensions.push({
            playerId: player.id,
            player: player.name,
            teamId,
            position: player.position,
            weeks,
            reason: randomSuspensionReason(this.rng)
          });
        }
      }
    }
    return { injuries, suspensions };
  }

  generateNarratives(weekResult) {
    const settings = this.getLeagueSettings();
    if (!settings.enableNarratives) return [];
    const notes = [];
    const blowouts = (weekResult.games || []).filter((g) => Math.abs((g.homeScore || 0) - (g.awayScore || 0)) >= 20);
    for (const game of blowouts.slice(0, 2)) {
      const winner = game.winnerId || "TIE";
      const loser = winner === game.homeTeamId ? game.awayTeamId : game.homeTeamId;
      const note = `${winner} dominated ${loser} in Week ${weekResult.week}`;
      this.logNews(note, { teamId: winner, opponent: loser, narrative: "blowout" });
      notes.push(note);
    }
    if (weekResult.week % 4 === 0) {
      const passing = this.statBook.getPlayerSeasonTable("passing", { year: this.currentYear, seasonType: "regular" });
      const rushing = this.statBook.getPlayerSeasonTable("rushing", { year: this.currentYear, seasonType: "regular" });
      const receiving = this.statBook.getPlayerSeasonTable("receiving", { year: this.currentYear, seasonType: "regular" });
      // Same skill-position rule as the MVP award itself — the watch headline
      // must never name an OL who happened to catch one pass.
      const offensiveWatch = [...passing, ...rushing, ...receiving]
        .filter((row) => ["QB", "RB", "WR", "TE"].includes(row.pos))
        .sort((a, b) => (b.av || 0) - (a.av || 0) || (b.td || 0) - (a.td || 0))[0];
      const rushLeader = rushing[0];
      if (offensiveWatch) {
        const note = `MVP watch: ${offensiveWatch.player} leads offensive AV (${offensiveWatch.av || 0})`;
        this.logNews(note, { playerId: offensiveWatch.playerId, teamId: offensiveWatch.tm, narrative: "mvp-watch" });
        notes.push(note);
      }
      if (rushLeader) {
        const note = `OPOY watch: ${rushLeader.player} leads rushing yards (${rushLeader.yds})`;
        this.logNews(note, { playerId: rushLeader.playerId, teamId: rushLeader.tm, narrative: "award-race" });
        notes.push(note);
      }
    }
    return notes;
  }

  initializePostseasonRoundFlow() {
    if (!this.postseasonState || Number(this.postseasonState.year) !== Number(this.currentYear)) {
      this.postseasonState = createPostseasonState({ league: this.league, year: this.currentYear });
    }
    return this.postseasonState;
  }

  setPostseasonMatchupPlans(game = nextPostseasonGame(this.postseasonState, this.league)) {
    if (!game) return null;
    const home = teamById(this.league, game.homeTeamId);
    const away = teamById(this.league, game.awayTeamId);
    if (home) home.weeklyPlan = this.buildWeeklyPlan(home.id, away?.id || null);
    if (away) away.weeklyPlan = this.buildWeeklyPlan(away.id, home?.id || null);
    return game;
  }

  preparePostseasonControlledGate() {
    const state = this.initializePostseasonRoundFlow();
    // Week18 can enter postseason while a qualifying bye club still carries
    // manual inactives. Keep the completed regular week; defer all playoff
    // simulation until its own advance can report the readiness refusal.
    if (!this.getAdvanceReadiness().ok) return null;
    let next = nextPostseasonGame(state, this.league);
    while (next && next.homeTeamId !== this.controlledTeamId && next.awayTeamId !== this.controlledTeamId) {
      simulateNextPostseasonGame({
        state,
        league: this.league,
        statBook: this.statBook,
        year: this.currentYear,
        rng: this.rng,
        mode: this.mode,
        ...this.postseasonRecoveryOptions()
      });
      next = nextPostseasonGame(state, this.league);
    }
    if (next) {
      // The week label for a postseason round is the sport's (football: 19-22).
      const weekByRound = this.sportRules.competition.postseason.roundWeeks || {};
      this.currentWeek = weekByRound[next.round] || this.currentWeek;
      this.setPostseasonMatchupPlans(next);
    }
    return next;
  }

  getPostseasonProgress() {
    const state = this.postseasonState;
    if (!state) return null;
    const next = nextPostseasonGame(state, this.league);
    const qualified = Object.values(state.seeds || {}).flat().some((entry) => entry.teamId === this.controlledTeamId);
    const champion = state.superBowl?.championTeamId === this.controlledTeamId;
    const controlledStatus = next && (next.homeTeamId === this.controlledTeamId || next.awayTeamId === this.controlledTeamId)
      ? "active"
      : state.status === "completed"
        ? champion ? "champion" : qualified ? "eliminated" : "not-qualified"
        : "waiting";
    return {
      schemaVersion: state.schemaVersion,
      status: state.status,
      stage: state.stage,
      round: next?.round || (state.status === "completed" ? "complete" : null),
      controlledStatus,
      nextGame: next,
      bracket: state.bracket,
      completedGames: state.gameArchiveEntries?.length || 0
    };
  }

  /**
   * Advances the season one step. The phase list, its order and each phase's
   * handler are the sport's calendar (src/sport/football/calendar.js); a phase
   * the calendar does not declare throws UnknownCalendarPhaseError.
   */
  advanceWeek() {
    const phase = calendarPhase(this.sportRules.calendar, this.phase);
    const readiness = this.getAdvanceReadiness();
    if (!readiness.ok) return readiness;
    return this[phase.handler]();
  }

  getAdvanceReadiness() {
    // Preview annual medical/rights authority before command validation reads
    // dashboard state or applies a GM choice/tactic. Recovery is not committed
    // until the actual annual stage succeeds.
    if ((this.league.sportId || 'football') === 'football' && this.phase === 'offseason') {
      const preview = structuredClone(this.league);
      try {
        validateSnapshotOffseasonMedicalCalendar(preview);
        if (this.league.offseasonPipeline?.rosterRolloverYear !== this.currentYear)
          advancePreRolloverMedicalCalendar(preview, { completedYear: this.currentYear,preserveAdmittedRights:true,annualTransition:true });
        assertAnnualElevationInjuryContractTransition(preview);
        const stage=this.league.offseasonPipeline?.stage;
        if(stage&&offseasonStage(this.sportRules.calendar,stage)?.handler)
          advanceOffseasonMedicalCalendar(preview,{completedYear:this.currentYear,stage});
      } catch (error) {
        if ([400,409].includes(error.status) && /^(ELEVATION_INJURY_|PRE_ROLLOVER_MEDICAL_|OFFSEASON_MEDICAL_|ADMITTED_INJURY_)/.test(error.reasonCode || '')) {
          return { ok:false, status:error.status, reasonCode:error.reasonCode, error:error.message,
            ...(error.playerId ? { playerId:error.playerId } : {}) };
        }
        throw error;
      }
    }
    if (!this.sportRules.match.checkReadiness) return { ok: true };
    let teamIds = [];
    let readinessContext={};
    let league = this.league;
    if (this.phase === "regular-season") {
      readinessContext={year:this.currentYear,weekBlock:this.seasonSchedule[this.currentWeek-1]};
      if ((league.sportId||'football')==='football'&&this.currentYear>=2023&&readinessContext.weekBlock) {
        try {
          // Validate source wages and recovery before dashboard/GM effects,
          // regardless of whether the current roster already passes readiness.
          previewRegularMedicalRecovery(league,{year:this.currentYear,week:this.currentWeek,
            getTeamModifiers:teamId=>{
              const team=teamById(league,teamId);
              return teamWorldStateModifiers(team,team?teamPlayersAll(league,teamId):[]);
            }});
        } catch(error) {
          if(error.status===400&&/^(ADMITTED_INJURY_|REGULAR_MEDICAL_RECOVERY_)/.test(error.reasonCode||''))
            return {ok:false,status:error.status,reasonCode:error.reasonCode,error:error.message};
          throw error;
        }
      }
      teamIds = (this.seasonSchedule[this.currentWeek - 1]?.games || [])
        .flatMap(game => [game.homeTeamId, game.awayTeamId]);
      // S131 [injury-clock-truth]: weekly recovery now elapses after the
      // week's games, so kickoff sees the live injury state. Readiness is
      // checked on that state; previewing recovery here would admit a roster
      // that simulateRegularSeasonWeek then refuses after maintenance ran.
    } else if (this.phase === "postseason") {
      // The command can play other clubs' games before/after the controlled
      // gate. Check all surviving clubs before applying any of those results.
      const state = this.postseasonState || createPostseasonState({
        league: { ...league, teams: league.teams.map(team => ({ ...team, season: { ...team.season } })) },
        year: this.currentYear
      });
      if (state.status === "completed") return { ok: true };
      const eliminated = new Set((state.gameArchiveEntries || []).map(game =>
        game.winnerId === game.homeTeamId ? game.awayTeamId : game.homeTeamId));
      teamIds = Object.values(state.seeds || {}).flat().map(entry => entry.teamId).filter(id => !eliminated.has(id));
      if ((league.sportId || 'football') === 'football') {
        try {
          league = previewPostseasonClubAvailability({state, league, teamIds, year: this.currentYear,
            getTeamModifiers: this.postseasonRecoveryOptions().getTeamModifiers});
        } catch(error) {
          if(error.status===400&&/^(ADMITTED_POSTSEASON_|ADMITTED_INJURY_)/.test(error.reasonCode||''))
            return {ok:false,status:error.status,reasonCode:error.reasonCode,error:error.message};
          throw error;
        }
      }
      if ((league.sportId || 'football') === 'football' && this.currentYear >= 2022) {
        const next = nextPostseasonGame(state, league);
        const game = standardElevationGame({ ...next, year: this.currentYear, week: 0, seasonType: 'playoffs',
          label: this.sportRules.competition.postseason.gameLabel(next) });
        league = previewCpuStandardElevations({ league, games: [game], excludeTeamIds: [this.controlledTeamId] }).league;
        const knownIds = [game.homeTeamId, game.awayTeamId];
        const knownReadiness = this.sportRules.match.checkReadiness({ league, teamIds: knownIds, game, postseasonState: state });
        if (!knownReadiness.ok) return knownReadiness;
        // A future round's opponent may not be known yet. Do not manufacture
        // its game or reserve pay during this all-survivor preflight. A CPU
        // club with healthy eligible practice depth can make its legal choice
        // at its own actual game boundary; that engine preflight remains final.
        teamIds = teamIds.filter(teamId => !knownIds.includes(teamId)).filter(teamId => teamId === this.controlledTeamId
          || (league.financialYear ?? league.year) !== this.currentYear
          || league.capLedger?.[teamId]?.rolloverAppliedThroughYear >= this.currentYear
          || capSpaceForTeam(league, teamId) < 0
          || !league.players.some(player => player.teamId === teamId && player.rosterSlot === 'practice'
            && player.designations?.gameDayInactive !== true
            && !pendingStandardElevation(player)
            && standardElevationPracticeEligibility(player, {teamId,year:this.currentYear}).ok));
      }
    }
    if ((league.sportId || 'football') === 'football' && this.phase === 'regular-season' && readinessContext.weekBlock) {
      league = previewCpuStandardElevations({ league, excludeTeamIds: [this.controlledTeamId],
        games: readinessContext.weekBlock.games.map(game => ({ ...game, year: this.currentYear,
          week: readinessContext.weekBlock.week, seasonType: 'regular' })) }).league;
    }
    return this.sportRules.match.checkReadiness({ league, teamIds,...readinessContext });
  }

  /** Moves to the phase the calendar declares after the current one. */
  enterNextCalendarPhase() {
    this.phase = nextCalendarPhaseId(this.sportRules.calendar, this.phase);
    return this.phase;
  }

  advanceRegularSeasonPhase() {
    const admittedAccrual=(this.league.sportId||'football')==='football'&&this.currentYear>=2023&&this.seasonSchedule[this.currentWeek-1]
      ?previewAdmittedRegularAccrual(this.league,{year:this.currentYear,week:this.currentWeek}):[];
    const injuryAccrual=(this.league.sportId||'football')==='football'&&this.seasonSchedule[this.currentWeek-1]
      ?previewRegularInjuryAccrual(this.league,{year:this.currentYear,week:this.currentWeek}):[];
    this.runStaffAndStrategyRefresh();
    // S86 [audit #1] — runStaffAndStrategyRefresh rebuilds every team's
    // weeklyPlan wholesale, which is what silently erased the player's chosen
    // weekly tactic. Apply the staged tactic to the freshly rebuilt plan, so
    // the simulator actually observes the decision. Consumed exactly once.
    consumePendingWeeklyTactic(this);
    this.grantWeeklyScoutingPoints();
    const weekBlock = this.seasonSchedule[this.currentWeek - 1];
    // S131 [injury-clock-truth] — a recovery week elapses only for a week the
    // player actually sat out. With the tick before kickoff, an "Out 1W" injury
    // healed before the very next game and every injury cost one game fewer than
    // its label (probe, seed 131: 297 of 316 Out 1W missed no game;
    // reports/s131-injury-clock-probe.json). The tick now runs after this
    // week's games and both injury rolls; a week with no games (season end)
    // still elapses here.
    if (!weekBlock) this.decrementAvailability({deferAdmittedPay:true});
    this.processWaivers();
    this.runAiTeamMaintenance();
    // Premium free agency is a live weekly market (S62): rivals bid, then
    // the multi-offer resolution runs — the player can be outbid and learns
    // exactly what won.
    this.submitCpuFreeAgencyOffers();
    this.processFreeAgencyMarket();
    if (!weekBlock) {
      this.enterNextCalendarPhase();
      return { ok: true, phase: this.phase, message: "Regular season complete. Advance again for playoffs." };
    }

    const simStart = Date.now();
    // Teams coming off a scheduled bye carry a rest edge into this week,
    // derived from the previous week block's absences (source schedule truth).
    const previousBlock = this.seasonSchedule[this.currentWeek - 2] || null;
    const restedTeamIds = previousBlock
      ? this.league.teams
          .map((team) => team.id)
          .filter((teamId) =>
            !previousBlock.games.some(
              (game) => game.homeTeamId === teamId || game.awayTeamId === teamId
            )
          )
      : [];
    const previousMilestoneStats = capturePlayerMilestoneStats(this.league.players, this.currentYear);
    const weekResult = simulateRegularSeasonWeek({
      league: this.league,
      statBook: this.statBook,
      year: this.currentYear,
      weekBlock,
      rng: this.rng,
      mode: this.mode,
      restedTeamIds,
      excludeElevationTeamIds: [this.controlledTeamId]
    });
    if((this.league.sportId||'football')==='football')commitRegularInjuryAccrual(this.league,
      {year:this.currentYear,week:this.currentWeek,receipts:injuryAccrual});
    if((this.league.sportId||'football')==='football'&&this.currentYear>=2023)commitAdmittedRegularAccrual(this.league,
      {year:this.currentYear,week:this.currentWeek,receipts:admittedAccrual});
    if((this.league.sportId||'football')==='football'&&this.currentYear>=2023)
      for(const game of weekResult.games)recordAdmittedPensionGameService({league:this.league,result:game});
    this.trackTiming("simulate-week", Date.now() - simStart);
    this.trackCounter("weeks-simulated", 1);
    // Weekly recovery for the game just played (see S131 note above): injuries
    // that kept a player out of this week's game advance one week. Both injury
    // sources for this week — generateWeekEvents and rollGameInjuries — run
    // after this line, so a fresh injury is never aged before its first absence.
    this.decrementAvailability({deferAdmittedPay:true});
    applyWeekMorale(this.league, weekResult);
    const events = this.generateWeekEvents(weekResult);
    weekResult.events = events;
    weekResult.narratives = this.generateNarratives(weekResult);
    this.processOwnerFinances(weekResult);
    this.refreshChemistryAndSchemeFit();

    // ── Engine hooks ──────────────────────────────────────────────────────
    // Injury rolls for every game this week
    const injuryMultiplier = this.league.settings?.allowInjuries === false ? 0 : this.league.settings?.injuryRateMultiplier ?? 1.0;
    const injuryModifierCache = new Map();
    const injuryModifiers = (teamId) => {
      if (injuryModifierCache.has(teamId)) return injuryModifierCache.get(teamId);
      const team = teamById(this.league, teamId);
      const modifiers = teamWorldStateModifiers(team, team ? teamPlayersAll(this.league, teamId) : []);
      injuryModifierCache.set(teamId, modifiers);
      return modifiers;
    };
    // Frame Matters: one set of position centres for the week's injury rolls.
    const frameNorms = buildFrameNorms(this.league.players || []);
    for (const game of weekResult.games) {
      // Injury exposure is limited to players who actually dressed: the same
      // dressed-roster authority that builds lineups (active slot, not IR/PUP/NFI,
      // not game-day inactive, not already out) owns candidate selection.
      const homePlayers = this.gameDressedPlayers(game, game.homeTeamId);
      const awayPlayers = this.gameDressedPlayers(game, game.awayTeamId);
      const injured = rollGameInjuries(homePlayers, awayPlayers, this.rng, injuryMultiplier, {
        gameId:game.gameId,
        getTeamModifiers: injuryModifiers,
        frameNorms
      });
      for (const { player } of injured) {
        reportSignificantInjury(this.league, player, this.currentYear, weekResult.week);
      }
    }
    // Beat reporter: results, milestones, streaks
    reportWeeklyResults(this.league, weekResult, this.currentYear);
    reportPlayerMilestones(this.league, this.league.players, this.currentYear, weekResult.week, previousMilestoneStats);
    reportStreaks(this.league, this.currentYear, weekResult.week);
    // Rivalry DNA
    recordWeekRivalries(this.league, weekResult, this.currentYear);
    // Press conference quotes for controlled team's game
    generatePressConference(this.league, weekResult, this.controlledTeamId, this.currentYear);
    // Narrative event engine + continuity threads (S29 — previously unwired)
    if (this.getLeagueSettings().enableNarratives) {
      runNarrativeChecks(this.league, this.currentYear, weekResult.week, this.rng);
      for (const thread of resolveContinuityThreads(this.league, { year: this.currentYear, week: weekResult.week })) {
        this.logNews(thread.resolution, {
          teamId: thread.teamId,
          playerId: thread.playerId,
          kind: "continuity-resolution",
          threadType: thread.type
        });
      }
    }
    // Fan sentiment update (uses current standings snapshot)
    updateFanSentiment(this.league, weekResult, this.currentYear);
    // The rest of the league acts too. The market proposes only CPU-to-CPU
    // packages; TradeService rechecks and commits every accepted swap.
    runCpuTradeMarket(this);
    // ─────────────────────────────────────────────────────────────────────

    // Archive first: gameArchive is the box-score authority every consumer
    // reads through, and the stored week records below keep only identity and
    // scoreline fields (see src/runtime/weekResultProjection.js). The live
    // `weekResult` returned to callers is untouched and still carries full
    // box scores for post-game consumers.
    this.archiveGameResults(weekResult.games);
    const leanWeek = toLeanWeekResult(weekResult);
    this.weekResultsCurrentSeason.push(leanWeek);
    this.league.weeklyHistory.push({ ...leanWeek, year: this.currentYear, week: weekResult.week });

    this.currentWeek += 1;
    const { calendar, structure } = this.sportRules;
    if (this.currentWeek > calendarPhaseWeekLimit(calendar, this.phase, structure)) {
      this.enterNextCalendarPhase();
      this.initializePostseasonRoundFlow();
      this.preparePostseasonControlledGate();
    }
    // The offer arrives at the next decision point, after the calendar has
    // confirmed that the player can still act before the deadline.
    const inboundOffer = generateInboundTradeOffers(this);
    if (inboundOffer) {
      reportInboundTradeOffer(this.league, inboundOffer);
    }
    resolveGmDecisionCommitments(this);
    // Owner confidence drifts from this week's observable results and any
    // commitment resolutions just recorded; the controlled team's receipt is
    // kept for the dashboard. Patience changes feed next week's heat.
    this.lastOwnerConfidenceReceipt = applyWeeklyOwnerConfidence({
      league: this.league,
      weekResult,
      currentYear: this.currentYear,
      commitmentWeek: this.currentWeek,
      controlledTeamId: this.controlledTeamId
    }) || this.lastOwnerConfidenceReceipt || null;
    this.registerOwnerUltimatumPressure();
    return { ok: true, phase: this.phase, week: weekResult.week, games: weekResult.games, events };
  }

  advancePostseasonPhase() {
    const state = this.initializePostseasonRoundFlow();
    let gate = this.preparePostseasonControlledGate();
    let controlledGame = null;
    if (gate && (gate.homeTeamId === this.controlledTeamId || gate.awayTeamId === this.controlledTeamId)) {
      this.setPostseasonMatchupPlans(gate);
      consumePendingWeeklyTactic(this);
      const resolved = simulateNextPostseasonGame({
        state,
        league: this.league,
        statBook: this.statBook,
        year: this.currentYear,
        rng: this.rng,
        mode: this.mode,
        ...this.postseasonRecoveryOptions()
      });
      controlledGame = resolved?.game || null;
      gate = this.preparePostseasonControlledGate();
    }

    if (state.status !== "completed") {
      return {
        ok: true,
        phase: this.phase,
        year: this.currentYear,
        week: this.currentWeek,
        games: controlledGame ? [controlledGame] : [],
        postseasonProgress: this.getPostseasonProgress()
      };
    }

    if ((this.league.sportId || 'football') === 'football') finishPostseasonRecovery({
      state, league: this.league, year: this.currentYear, ...this.postseasonRecoveryOptions() });
    const playoffResult = postseasonResultFromState(state, this.league);

    const calibration = applySeasonRealismCalibration({
      league: this.league,
      year: this.currentYear,
      profile: this.realismProfile
    });

    this.lastCalibrationReport = calibration;
    this.statBook.archiveTeamSeason(this.currentYear);
    this.previousDivisionRanks = playoffResult.divisionRanksForNextYear;
    this.league.champions.push({
      year: this.currentYear,
      championTeamId: playoffResult.superBowl.championTeamId,
      runnerUpTeamId: playoffResult.superBowl.runnerUpTeamId,
      score: championScoreline(playoffResult.superBowl)
    });
    // Milestone celebrations (S62): titles, playoff wins, and eliminations
    // announce themselves through the inbox instead of dying in a table.
    if (this.controlledTeamId) {
      const controlledId = this.controlledTeamId;
      const superBowl = playoffResult.superBowl;
      const controlledGames = (playoffResult.gameArchiveEntries || []).filter(
        (game) => game.homeTeamId === controlledId || game.awayTeamId === controlledId
      );
      for (const game of controlledGames) {
        if (game.winnerId === controlledId && game.label !== "super-bowl") {
          reportMilestone(this.league, {
            type: "playoff-win",
            year: this.currentYear,
            teamIds: [controlledId],
            headline: `Playoff win: ${teamLabel(this.league, controlledId)} take the ${game.label || "playoff round"}`,
            detail: `${game.homeTeamId} ${game.homeScore} — ${game.awayScore} ${game.awayTeamId}. The run continues.`
          });
        }
      }
      if (superBowl.championTeamId === controlledId) {
        reportMilestone(this.league, {
          type: "championship",
          year: this.currentYear,
          teamIds: [controlledId],
          headline: `🏆 ${teamLabel(this.league, controlledId)} are world champions`,
          detail: `Final: ${superBowl.homeScore}-${superBowl.awayScore} over ${superBowl.runnerUpTeamId}. A season for the ages.`
        });
      } else {
        const lastGame = controlledGames[controlledGames.length - 1];
        if (lastGame && lastGame.winnerId && lastGame.winnerId !== controlledId) {
          const round = lastGame.label === "super-bowl" ? "the Championship Game" : `the ${lastGame.label || "playoffs"}`;
          reportMilestone(this.league, {
            type: "playoff-elimination",
            year: this.currentYear,
            teamIds: [controlledId],
            headline: `Season ends in ${round}`,
            detail: `${lastGame.homeTeamId} ${lastGame.homeScore} — ${lastGame.awayScore} ${lastGame.awayTeamId}. The locker room will carry this one into the offseason.`
          });
        }
      }
    }
    this.league.history.push({
      year: this.currentYear,
      standings: playoffResult.standings,
      superBowl: playoffResult.superBowl,
      playoffBracket: playoffResult.bracket,
      realismCalibration: calibration,
      weekly: this.weekResultsCurrentSeason
    });
    this.logTransaction({
      type: "championship",
      teamId: playoffResult.superBowl.championTeamId,
      details: {
        runnerUp: playoffResult.superBowl.runnerUpTeamId,
        score: championScoreline(playoffResult.superBowl)
      }
    });
    this.lastAwardSummary = estimateAwards(this, this.currentYear, playoffResult);
    this.latestPostseason = playoffResult;
    // GM Legacy Score — update after each season
    let stewardshipReport = null;
    if (this.controlledTeamId) {
      const capSummary = this.getTeamCapSummary(this.controlledTeamId);
      const seasonAvByPlayerId = Object.fromEntries(
        [...collectSeasonAvMap(this, this.currentYear, "regular")].map(([playerId, row]) => [playerId, Number(row?.av || 0)])
      );
      const currentReport = generateGMReportCard(
        teamById(this.league, this.controlledTeamId),
        teamPlayersAll(this.league, this.controlledTeamId),
        this.currentYear,
        {
          capSummary,
          transactions: this.league.transactionLog || [],
          seasonAvByPlayerId
        }
      );
      const previousReport = (this.league.gmStewardshipReports || [])
        .filter((entry) => Number(entry.year) < Number(this.currentYear))
        .sort((a, b) => Number(b.year) - Number(a.year))[0] || null;
      stewardshipReport = attachTrend(currentReport, previousReport);
      this.league.gmStewardshipReports = [
        ...(this.league.gmStewardshipReports || []).filter((entry) => Number(entry.year) !== Number(this.currentYear)),
        stewardshipReport
      ].sort((a, b) => Number(a.year) - Number(b.year)).slice(-30);
      updateGmLegacyAfterSeason(this.league, this.controlledTeamId, this.currentYear, { capSummary, stewardshipReport });
      // Adaptive League (S70): opt-in, bounded, announced; no-op when off.
      applyAdaptiveDifficultyAfterSeason(this);
    }
    // The owner's season review: a warning, or — where these rules allow it and
    // he has warned before — a change at general manager.
    const ownerReview = this.controlledTeamId ? reviewGmSeason(this) : null;
    this.pendingSeasonWrap = {
      year: this.currentYear,
      superBowl: playoffResult.superBowl,
      awards: this.lastAwardSummary,
      stewardshipReport,
      ownerReview
    };
    this.archiveGameResults(playoffResult.gameArchiveEntries);
    this.postseasonState = null;
    const capsuleGrade = gradeTimeCapsule({ league: this.league, statBook: this.statBook, year: this.currentYear });
    if (capsuleGrade) {
      this.logNews(
        `The results are in: the beat reporter went ${capsuleGrade.hits}-${capsuleGrade.misses}${capsuleGrade.pushes ? ` (${capsuleGrade.pushes} push)` : ""} on preseason predictions`,
        { year: this.currentYear, kind: "time-capsule-receipts", verdict: capsuleGrade.reporterVerdict }
      );
    }
    this.logNews(`${playoffResult.superBowl.championTeamId} won the championship`, {
      teamId: playoffResult.superBowl.championTeamId,
      runnerUp: playoffResult.superBowl.runnerUpTeamId
    });
    this.enterNextCalendarPhase();
    return {
      ok: true,
      phase: this.phase,
      year: this.currentYear,
      week: this.currentWeek,
      games: controlledGame ? [controlledGame] : [],
      superBowl: playoffResult.superBowl,
      awards: this.lastAwardSummary
    };
  }

  // S133 draft-day stories: three seasons on, the league news names the class's
  // biggest late-round steal and first-round bust, with the combine numbers
  // that were on the board that day. Reads history only; draws no random number.
  reportDraftRetrospective() {
    const year = Number(this.currentYear) - 3;
    const draft = (this.league.draftHistory || []).find((entry) => Number(entry.year) === year);
    if (!draft?.selections?.length) return [];
    const people = new Map([...(this.league.players || []), ...(this.league.retiredPlayers || [])].map((player) => [player.id, player]));
    const rows = draft.selections.map((selection) => ({ selection, player: people.get(selection.playerId) })).filter((row) => row.player);
    const combineLine = (player) => {
      const workout = player.scouting?.combine || player.workout || {};
      const parts = [
        Number.isFinite(Number(workout.forty)) ? `${Number(workout.forty).toFixed(2)} forty` : null,
        Number.isFinite(Number(player.measurements?.wingspanInches)) ? `${Number(player.measurements.wingspanInches).toFixed(1)}-inch wingspan` : null
      ].filter(Boolean);
      return parts.length ? ` On draft day he ran a ${parts.join(" with a ")}.` : "";
    };
    const steal = rows.filter(({ selection, player }) => Number(selection.round) >= 4 && Number(player.overall) >= 80)
      .sort((a, b) => Number(b.player.overall) - Number(a.player.overall) || String(a.player.id).localeCompare(String(b.player.id)))[0];
    const bust = rows.filter(({ selection, player }) => Number(selection.round) === 1 && Number(player.overall) < 70)
      .sort((a, b) => Number(a.player.overall) - Number(b.player.overall) || String(a.player.id).localeCompare(String(b.player.id)))[0];
    const reported = [];
    for (const [kind, row] of [["steal", steal], ["bust", bust]]) {
      if (!row) continue;
      const { selection, player } = row;
      reportMilestone(this.league, {
        type: `draft-${kind}`,
        year: this.currentYear,
        teamIds: [selection.teamId].filter(Boolean),
        playerIds: [player.id],
        headline: kind === "steal"
          ? `Steal of the ${year} draft: ${player.name}, round ${selection.round}`
          : `Bust of the ${year} draft: ${player.name}, pick ${selection.pick}`,
        detail: kind === "steal"
          ? `Taken ${selection.pick}th overall by ${selection.teamId}, now rated ${player.overall}.${combineLine(player)}`
          : `A first-round pick by ${selection.teamId} three seasons ago, now rated ${player.overall}.${combineLine(player)}`
      });
      reported.push(kind);
    }
    return reported;
  }

  advanceSeasonAwardsPhase() {
    // Hall of Fame inductions announce themselves (S62): diff the hall
    // before/after refresh and celebrate new members through the inbox.
    const hofBefore = new Set((this.league.hallOfFame || []).map((entry) => entry.playerId));
    this.refreshHallOfFame();
    const inducted = (this.league.hallOfFame || []).filter((entry) => !hofBefore.has(entry.playerId));
    for (const entry of inducted.slice(0, 3)) {
      reportMilestone(this.league, {
        type: "hof-induction",
        year: this.currentYear,
        teamIds: (entry.teams || []).slice(0, 1),
        playerIds: [entry.playerId],
        headline: `🏛️ ${entry.player} elected to the Hall of Fame`,
        detail: `Career AV ${entry.careerAv} · ${entry.championships} title${entry.championships === 1 ? "" : "s"} · Class of ${this.currentYear}. Open the Hall to hold the induction ceremony.`
      });
    }
    this.reportDraftRetrospective();
    this.prepareDraft();
    this.seedCompLedgerForUpcomingOffseason();
    this.resetOffseasonPipeline(this.currentYear);
    this.league.freeAgencyMarket.stage = "legal-tampering";
    this.seasonsSimulated += 1;
    this.enterNextCalendarPhase();
    return {
      ok: true,
      phase: this.phase,
      year: this.currentYear,
      awards: this.lastAwardSummary,
      superBowl: this.pendingSeasonWrap?.superBowl || this.latestPostseason?.superBowl || null,
      message: "Season awards finalized. Offseason has begun."
    };
  }

  advanceOffseasonPhase() {
    const stageResult = this.advanceOffseasonPipeline();
    if (stageResult.completed) {
      this.league.freeAgencyMarket.stage = "post-draft";
      this.startSeason(this.currentYear + 1);
      this.ensureDraftPickAssets();
      this.logNews(`Offseason complete: ${this.currentYear} season has started`, { year: this.currentYear });
      return {
        ok: true,
        phase: this.phase,
        year: this.currentYear,
        pipeline: stageResult,
        message: "Offseason complete, new season started."
      };
    }
    if (this.getLeagueSettings().autoProgressOffseason) {
      let guard = 0;
      let auto = stageResult;
      // Stop on a stage that wants the GM (draft clock, open free-agency wave)
      // instead of burning the guard against a stage that will not advance.
      while (!auto.completed && !auto.userActionRequired && guard < 24) {
        auto = this.advanceOffseasonPipeline();
        guard += 1;
      }
      if (auto.completed) {
        this.league.freeAgencyMarket.stage = "post-draft";
        this.startSeason(this.currentYear + 1);
        this.ensureDraftPickAssets();
      }
      return { ok: true, phase: this.phase, year: this.currentYear, pipeline: auto, message: auto.message };
    }
    return { ok: true, phase: this.phase, year: this.currentYear, pipeline: stageResult, message: stageResult.message };
  }

  simulateOneSeason({ runOffseasonAfter = true, stopOnDismissal = false } = {}) {
    const previousDepth = wholeSeasonManagementDepth.get(this) || 0;
    wholeSeasonManagementDepth.set(this, previousDepth + 1);
    try {
      const seasonYear = this.currentYear;
      // A saved awards/offseason session already completed its games. Capture
      // that result before startSeason clears the wrap and postseason fields.
      const completedPhase = this.phase === "season-awards" || this.phase === "offseason";
      const completedWrap = this.pendingSeasonWrap?.year === seasonYear ? this.pendingSeasonWrap : null;
      let post = completedPhase ? {
        year: seasonYear,
        superBowl: completedWrap?.superBowl || this.latestPostseason?.superBowl || null
      } : null;
      const advance = () => {
        const result = this.advanceWeek();
        if (result?.ok === false) throw new MatchReadinessError(result);
        return result;
      };
      while (this.phase === "regular-season") advance();
      // Interactive postseason advancement is deliberately one controlled-team
      // game per command. This method is the explicit whole-season delegation
      // path, so it must consume every persisted round gate before returning.
      while (this.phase === "postseason") post = advance();
      // A dismissed general manager chooses the next club before the offseason runs.
      if (runOffseasonAfter && !(stopOnDismissal && isGmDismissed(this.league))) {
        let guard = 0;
        while ((this.phase === "season-awards" || this.phase === "offseason") && guard < 32) {
          if (this.getOffseasonPipeline().stage === "draft" && this.getDraftAuthority().userActionRequired) {
            // simulateOneSeason is the explicit whole-season delegation command; interactive advance remains blocked.
            this.runCpuDraft({ untilUserPick: false });
          }
          advance();
          guard += 1;
        }
      }
      return {
        year: post?.year ?? seasonYear,
        superBowl: post?.superBowl ?? null,
        championTeamId: post?.superBowl?.championTeamId,
        calibrationSummary: this.lastCalibrationReport
      };
    } finally {
      if (previousDepth) wholeSeasonManagementDepth.set(this, previousDepth);
      else wholeSeasonManagementDepth.delete(this);
    }
  }

  simulateSeasons(count = 1, { runOffseasonAfterLast = true, stopOnDismissal = false } = {}) {
    const safeCount = normalizeCount(count, 1, 100, 1);
    const summaries = [];
    for (let i = 0; i < safeCount; i += 1) {
      summaries.push(
        this.simulateOneSeason({
          runOffseasonAfter: runOffseasonAfterLast || i < safeCount - 1,
          stopOnDismissal
        })
      );
      if (stopOnDismissal && isGmDismissed(this.league)) break;
    }
    return summaries;
  }

  createScoutedDraftProspects({ size, year, rankOffset = 0 }) {
    return createDraftClass({ size, year, rng: this.rng, familyAnchors:[...this.league.players,...(this.league.retiredPlayers || [])] }).map((player,index)=>({
      ...player,
      scouting: {
        rank: rankOffset + index + 1,
        projectedRound: Math.min(7,Math.floor((rankOffset+index)/32)+1),
        combine: generatePlayerWorkout(player,{year}),
        proDayBoost: this.rng.int(-2,4),
        scoutedOverall: clamp(player.overall+this.rng.int(-6,7),50,95)
      }
    }));
  }

  prepareDraft({ scoutingOnly = false } = {}) {
    const previousDraft = this.league.pendingDraft;
    const draftYear = this.currentYear + 1;
    if (previousDraft?.completed && Array.isArray(previousDraft.selections) && previousDraft.selections.length) {
      if (!Array.isArray(this.league.draftHistory)) this.league.draftHistory = [];
      const receipt = {
        schemaVersion: "1.0",
        year: Number(previousDraft.year),
        completed: true,
        selections: previousDraft.selections.map((selection) => ({ ...selection }))
      };
      const completedDrafts = [
        receipt,
        ...this.league.draftHistory.filter((entry) => Number(entry.year) !== receipt.year)
      ];
      this.league.draftHistory = completedDrafts.slice(0, 12);
      for (const draft of completedDrafts.slice(12)) {
        const selections = (draft.selections || [])
          .filter((selection) => selection?.playerId || selection?.player)
          .map(({ originalTeamId, round, pick, teamId, teamName, playerId, player, pos, userSelected, compensatory }) =>
            ({ originalTeamId, round, pick, teamId, ...(teamName && { teamName }), playerId, player, pos, userSelected, ...(compensatory && { compensatory }) }));
        if (!selections.length) continue;
        this.league.archivedDraftPicks = [
          { year: draft.year, selections },
          ...(this.league.archivedDraftPicks || []).filter((entry) => entry.year !== draft.year)
        ];
      }
    }
    if (Number(previousDraft?.year) === draftYear) {
      // Archive a completed board even when retaining the same-year class.
      // The season's investment is in these athletes, not a replacement class.
      // Update live ownership/capacity only before the first selection. Do not
      // reinitialize private reads, points, flags or a locked preference board.
      if (scoutingOnly) previousDraft.scoutingOnly = true;
      if (!previousDraft.completed) {
        this.refreshDraftOrder();
        if (previousDraft.scoutingOnly === true && !scoutingOnly) previousDraft.scoutingOnly = false;
      }
      return previousDraft;
    }
    this.ensureDraftPickAssets();
    const { slots, source } = this.buildDraftOrder(draftYear);
    const prospects = this.createScoutedDraftProspects({ size: draftCohortSize(slots.length), year: draftYear });
    // `order` stays a flat team-per-selection list so every consumer indexes it
    // the same way; before S67 it held 32 entries and was walked with `% 32`,
    // which silently discarded pick ownership and broke any consumer that tried
    // to look past round one.
    const order = slots.map((slot) => slot.teamId);
    const mockDraft = prospects.slice(0, Math.min(32, slots.length)).map((prospect, idx) => ({
      pick: idx + 1,
      teamId: order[idx],
      playerId: prospect.id,
      player: prospect.name,
      pos: prospect.position
    }));

    this.league.pendingDraft = {
      year: draftYear,
      scoutingOnly,
      cohort: { ...DRAFT_COHORT_POLICY, generatedCount: prospects.length },
      available: prospects,
      order,
      slots,
      orderSource: source,
      currentPick: 1,
      totalPicks: slots.length,
      completed: false,
      mockDraft,
      selections: []
    };
    this.initializeDraftScouting();
    this.applyPendingStartScenarioScoutingDirective();
    return this.league.pendingDraft;
  }

  /**
   * Re-derive the pending draft's board from the live ledger (S67).
   *
   * Safe to call at any time before the first selection. Once a pick has been
   * made the board is frozen, because re-sorting mid-draft would change which
   * team already picked.
   */
  refreshDraftOrder() {
    const draft = this.league.pendingDraft;
    if (!draft || draft.completed) return null;
    if ((draft.currentPick || 1) > 1) return draft;
    const { slots, source } = this.buildDraftOrder(draft.year);
    if (!slots.length) return draft;
    // Only newly marked cohorts can grow before selection. Historical saved
    // boards remain authoritative, and the first pick freezes the whole board.
    if (draft.cohort != null) {
      validateDraftCohortPolicy(draft.cohort);
      if (!Array.isArray(draft.available) || draft.available.length!==draft.cohort.generatedCount)
        throw new TypeError('Draft cohort population does not match its record');
      const needed=draftCohortSize(slots.length)-draft.available.length;
      if (needed>0) {
        draft.available.push(...this.createScoutedDraftProspects({size:needed,year:draft.year,rankOffset:draft.available.length}));
        draft.cohort.generatedCount=draft.available.length;
      }
    }
    draft.slots = slots;
    draft.order = slots.map((slot) => slot.teamId);
    draft.orderSource = source;
    draft.totalPicks = slots.length;
    draft.mockDraft = (draft.available || []).slice(0, Math.min(32, slots.length)).map((prospect, idx) => ({
      pick: idx + 1,
      teamId: draft.order[idx],
      playerId: prospect.id,
      player: prospect.name,
      pos: prospect.position
    }));
    return draft;
  }

  getDraftState() {
    const draft = this.league.pendingDraft;
    if (!draft || draft.scoutingOnly === true) return null;
    const scouting = this.league.scouting?.teams?.[this.controlledTeamId];
    return {
      ...draft,
      // S108 — the draft surface used to ship every prospect's true overall
      // and true potential beside a scouting board that charges points for a
      // 72%-accurate read. The truth stays on `league.pendingDraft` for the
      // engine (CPU picks, on-clock market, the reveal itself); the surface
      // gets the scout's numbers. Potential had no fogged counterpart at all,
      // so one is derived here from a keyed generator — off the main RNG
      // stream, so no seeded league's draws move, and stable per prospect so
      // a reload does not re-roll the fog.
      available: (draft.available || []).map((prospect) => {
        const view = scoutedProspectView(prospect, draft.year);
        const clubOverall = scouting?.evaluations?.[prospect.id];
        if (Number.isFinite(clubOverall)) {
          view.scouting.clubOverall = clubOverall;
          view.scouting.clubPointsSpent = scouting.effort?.[prospect.id] || 0;
        }
        return view;
      }),
      onClockTradeMarket: this.getOnClockTradeMarket()
    };
  }

  getOnClockTradeMarket() {
    const draft = this.league.pendingDraft;
    if (!draft || draft.completed || draft.scoutingOnly === true) return { active: false, fingerprint: null, offers: [] };
    const slot = draftSlotForPick(draft);
    const livePick = slot?.pickId ? this.getDraftPickById(slot.pickId) : null;
    const scoutingBoard = this.controlledTeamId
      ? this.ensureScoutingTeamState(this.controlledTeamId).board || []
      : [];
    const fingerprint = buildOnClockFingerprint({ draft, slot, pick: livePick, scoutingBoard });
    const offers = buildOnClockTradeOffers({
      league: this.league,
      draft,
      slot,
      livePick,
      controlledTeamId: this.controlledTeamId,
      teams: this.league.teams,
      futurePicks: this.league.draftPicks || [],
      scoutingBoard,
      rosterNeeds: (teamId) => this.getRosterNeedSummary(teamId)
    });
    return {
      active: slot?.teamId === this.controlledTeamId && Boolean(livePick),
      fingerprint,
      livePickId: livePick?.id || null,
      offers
    };
  }

  resolveOnClockTrade({ offerId, expectedFingerprint, action = "accept" } = {}) {
    const normalizedAction = String(action || "accept").toLowerCase();
    if (!["accept", "counter", "decline"].includes(normalizedAction)) {
      return { ok: false, status: 400, reasonCode: "invalid-action", error: "Action must be accept, counter, or decline." };
    }
    const market = this.getOnClockTradeMarket();
    if (!market.active) return { ok: false, status: 409, reasonCode: "not-on-clock", error: "Your franchise is not on the clock." };
    if (!expectedFingerprint || expectedFingerprint !== market.fingerprint) {
      return {
        ok: false,
        status: 409,
        reasonCode: "stale-on-clock-offer",
        error: "The draft board or pick ownership changed. Reload the market before acting.",
        market
      };
    }
    const offer = market.offers.find((entry) => entry.id === offerId);
    if (!offer) return { ok: false, status: 404, reasonCode: "offer-unavailable", error: "That on-clock offer is no longer available." };
    const draft = this.league.pendingDraft;
    if (normalizedAction === "decline") {
      if (!draft.declinedOnClockOffers || typeof draft.declinedOnClockOffers !== "object") draft.declinedOnClockOffers = {};
      const declined = new Set(draft.declinedOnClockOffers[market.fingerprint] || []);
      declined.add(offer.id);
      draft.declinedOnClockOffers[market.fingerprint] = [...declined];
      return { ok: true, action: "decline", accepted: false, offerId: offer.id, market: this.getOnClockTradeMarket() };
    }

    const resolvedOffer = normalizedAction === "counter"
      ? appendCounterPick(offer, this.league.draftPicks || [])
      : offer;
    if (!resolvedOffer) {
      return { ok: false, status: 409, reasonCode: "counter-unavailable", error: "This rival has no additional eligible pick to counter with." };
    }
    if (normalizedAction === "counter" && resolvedOffer.incomingValue > resolvedOffer.livePick.value * 1.35) {
      return {
        ok: true,
        action: "counter",
        accepted: false,
        reasonCode: "rival-counter-declined",
        error: `${resolvedOffer.teamName} declined the counter at its disclosed value boundary.`,
        offer: resolvedOffer,
        market
      };
    }

    const slot = draftSlotForPick(draft);
    const livePick = slot?.pickId ? this.getDraftPickById(slot.pickId) : null;
    const incoming = resolvedOffer.incomingPicks.map((pick) => this.getDraftPickById(pick.id));
    if (
      !slot || !livePick || livePick.ownerTeamId !== this.controlledTeamId ||
      slot.teamId !== this.controlledTeamId || incoming.some((pick) => !pick || pick.ownerTeamId !== resolvedOffer.teamId || pick.consumed === true)
    ) {
      return { ok: false, status: 409, reasonCode: "stale-on-clock-assets", error: "Pick ownership changed before the trade could commit." };
    }

    livePick.ownerTeamId = resolvedOffer.teamId;
    for (const pick of incoming) pick.ownerTeamId = this.controlledTeamId;
    slot.teamId = resolvedOffer.teamId;
    slot.acquired = resolvedOffer.teamId !== slot.originalTeamId;
    draft.order[draft.currentPick - 1] = resolvedOffer.teamId;
    const transaction = this.logTransaction({
      type: "draft-trade",
      teamA: this.controlledTeamId,
      teamB: resolvedOffer.teamId,
      details: {
        action: normalizedAction,
        fingerprint: market.fingerprint,
        livePick: { id: livePick.id, year: livePick.year, round: livePick.round, overall: draft.currentPick },
        picksToControlledTeam: incoming.map((pick) => ({ id: pick.id, year: pick.year, round: pick.round, originalTeamId: pick.originalTeamId })),
        disclosedValue: { outgoing: resolvedOffer.livePick.value, incoming: resolvedOffer.incomingValue }
      }
    });
    this.logNews(`${this.controlledTeamId} traded pick ${draft.currentPick} to ${resolvedOffer.teamId}`, {
      teamA: this.controlledTeamId,
      teamB: resolvedOffer.teamId,
      transactionId: transaction.id
    });
    const currentPick = draft.currentPick;
    const recipientPick = this.runCpuDraft({ picks: 1, untilUserPick: false });
    if (!recipientPick.ok || draft.currentPick !== currentPick + 1) {
      throw new Error("On-clock trade invariant failed: recipient did not consume exactly one live slot.");
    }
    const resumed = draft.completed ? null : this.runCpuDraft({ picks: 9999, untilUserPick: true });
    this.rebuildLookupIndexes();
    return {
      ok: true,
      action: normalizedAction,
      accepted: true,
      offer: resolvedOffer,
      transaction,
      recipientSelection: draft.selections.find((selection) => selection.pick === currentPick) || null,
      cpuPicksAfterTrade: 1 + Number(resumed?.completedPicks || 0),
      draft: this.getDraftState()
    };
  }

  getScheduleWeek(week = this.currentWeek) {
    const weekNumber = Number(week);
    if (!Number.isFinite(weekNumber)) return null;
    const weekBlock = this.seasonSchedule.find((entry) => entry.week === weekNumber);
    if (!weekBlock) return null;

    const historicalWeek = this.league.weeklyHistory
      .slice()
      .reverse()
      .find((entry) => entry.year === this.currentYear && entry.week === weekNumber);
    const playedByKey = new Map(
      (historicalWeek?.games || []).map((game) => [weekGameKey(game.homeTeamId, game.awayTeamId), game])
    );

    const games = weekBlock.games.map((game) => {
      const played = playedByKey.get(weekGameKey(game.homeTeamId, game.awayTeamId));
      return {
        week: weekNumber,
        homeTeamId: game.homeTeamId,
        awayTeamId: game.awayTeamId,
        played: Boolean(played),
        homeScore: played?.homeScore ?? null,
        awayScore: played?.awayScore ?? null,
        winnerId: played?.winnerId ?? null,
        isTie: played?.isTie ?? false
      };
    });

    const activeTeams = new Set(weekBlock.games.flatMap((game) => [game.homeTeamId, game.awayTeamId]));
    const byeTeams = this.league.teams
      .map((team) => team.id)
      .filter((teamId) => !activeTeams.has(teamId))
      .sort();

    return {
      year: this.currentYear,
      week: weekNumber,
      played: Boolean(historicalWeek),
      games,
      byeTeams
    };
  }

  archiveGameResults(games = []) {
    for (const game of games || []) {
      if (!game?.gameId || !game?.boxScore) continue;
      const summary = {
        gameId: game.gameId,
        year: game.year ?? this.currentYear,
        week: game.week ?? this.currentWeek,
        seasonType: game.seasonType || "regular",
        label: game.label || "game",
        homeTeamId: game.homeTeamId,
        awayTeamId: game.awayTeamId,
        homeScore: game.homeScore,
        awayScore: game.awayScore,
        winnerId: game.winnerId,
        isTie: game.isTie === true,
        boxScore: game.boxScore
      };
      const existing = this.league.gameArchive.findIndex((entry) => entry.gameId === summary.gameId);
      if (existing >= 0) this.league.gameArchive.splice(existing, 1, summary);
      else this.league.gameArchive.push(summary);
      recordLineupGameUsage(this.league, summary, this.controlledTeamId);
    }
    applyArchiveRetention(this.league);
  }

  /** S113: true potential for your own players and the retired; a scouting read otherwise. */
  visiblePotential(player) {
    if (!player) return null;
    if (player.status === "retired" || (this.controlledTeamId && player.teamId === this.controlledTeamId)) {
      return Number.isFinite(Number(player.potential)) ? Number(player.potential) : player.potential ?? null;
    }
    return scoutedPlayerPotential(player, this.currentYear);
  }

  /**
   * Prior single-season bests for the record watch (S113). Completed seasons
   * never change, so the book is memoized per year span and rebuilt only when
   * a season closes or another league is loaded.
   */
  getSeasonRecordBook() {
    const firstYear = Number(this.startYear) || this.currentYear;
    const key = `${this.rngStreams?.baseSeed ?? ""}:${firstYear}:${this.currentYear}`;
    if (this.seasonRecordBookCache?.key === key) return this.seasonRecordBookCache.book;
    const years = [];
    for (let year = firstYear; year < this.currentYear; year += 1) years.push(year);
    const book = buildSeasonRecordBook({
      years,
      seasonTable: (category, year) => this.statBook.getPlayerSeasonTable(category, { year, seasonType: "regular" })
    });
    this.seasonRecordBookCache = { key, book };
    return book;
  }
  getRecentBoxScores(teamId = this.controlledTeamId, limit = 8) {
    const safeLimit = normalizeCount(limit, 1, 20, 8);
    return this.league.gameArchive
      .filter((game) => game.homeTeamId === teamId || game.awayTeamId === teamId)
      .slice()
      .sort((a, b) => b.year - a.year || b.week - a.week || String(b.gameId).localeCompare(String(a.gameId)))
      .slice(0, safeLimit)
      .map((game) => ({
        gameId: game.gameId,
        year: game.year,
        week: game.week,
        seasonType: game.seasonType,
        label: game.label,
        homeTeamId: game.homeTeamId,
        awayTeamId: game.awayTeamId,
        homeTeamName: teamById(this.league, game.homeTeamId)?.name || game.homeTeamId,
        awayTeamName: teamById(this.league, game.awayTeamId)?.name || game.awayTeamId,
        homeScore: game.homeScore,
        awayScore: game.awayScore,
        winnerId: game.winnerId,
        isTie: game.isTie === true
      }));
  }

  getBoxScore(gameId) {
    const game = this.league.gameArchive.find((entry) => entry.gameId === gameId);
    if (!game) return null;
    return {
      ...game.boxScore,
      homeTeamName: teamById(this.league, game.homeTeamId)?.name || game.homeTeamId,
      awayTeamName: teamById(this.league, game.awayTeamId)?.name || game.awayTeamId
    };
  }

  logTransaction({ type, teamId = null, teamA = null, teamB = null, playerId = null, playerName = null, details = {} }) {
    this.league.transactionSeq += 1;
    const entry = {
      id: `TX-${this.currentYear}-${this.league.transactionSeq}`,
      seq: this.league.transactionSeq,
      year: this.currentYear,
      week: this.currentWeek,
      phase: this.phase,
      type,
      ...pickDefined({ teamId, teamA, teamB, playerId, playerName }),
      details
    };
    if (isDecisionTrade(entry)) {
      entry.decisionTeamId = involvesClub(entry, this.controlledTeamId) ? this.controlledTeamId : null;
      if (entry.decisionTeamId) {
        entry.teamAName = this.getTeamById(teamA)?.name;
        entry.teamBName = this.getTeamById(teamB)?.name;
      }
    }
    if (isCoachingDecision(entry) && teamId === this.controlledTeamId) entry.decisionTeamId = teamId;
    this.league.transactionLog.push(entry);
    if (this.league.transactionLog.length > 5000) {
      for (const expired of this.league.transactionLog.splice(0, this.league.transactionLog.length - 5000)) {
        archiveTradeDecision(this.league, expired, this.controlledTeamId);
        archiveLineupDecision(this.league, expired);
        archiveCoachingDecision(this.league, expired, this.controlledTeamId);
      }
    }
    this.appendEvent("transaction", entry);
    return entry;
  }

  getTransactionLog({ limit = 250, team = null, type = null, year = null, playerId = null } = {}) {
    const safeLimit = normalizeCount(limit, 1, 2000, 250);
    const log = this.league.transactionLog;
    const matches = [];
    for (let index = log.length - 1; index >= 0 && matches.length < safeLimit; index -= 1) {
      const entry = log[index];
      if ((team && entry.teamId !== team && entry.teamA !== team && entry.teamB !== team) ||
          (type && entry.type !== type) || (year != null && entry.year !== year) ||
          (playerId && entry.playerId !== playerId)) continue;
      matches.push(entry);
    }
    return matches;
  }

  getTradedPickOutcomes(transactions) {
    const wanted = new Set();
    for (const entry of transactions) {
      const details = entry.details || {};
      const picks = entry.type === "trade" ? [...(details.picksFromA || []), ...(details.picksFromB || [])] :
        entry.type === "draft-trade" ? [details.livePick, ...(details.picksToControlledTeam || [])] : [];
      for (const pick of picks) {
        if (pick?.id) wanted.add(pick.id);
      }
    }
    const outcomes = [];
    if (!wanted.size) return outcomes;
    const drafts = [...(this.league.draftHistory || [])];
    if (this.league.pendingDraft && !drafts.some(draft => draft.year === this.league.pendingDraft.year)) drafts.push(this.league.pendingDraft);
    drafts.push(...(this.league.archivedDraftPicks || []));
    for (const draft of drafts) {
      for (const selection of draft.selections || []) {
        if (selection.compensatory || !selection.originalTeamId) continue;
        const pickId = `PICK-${draft.year}-${selection.originalTeamId}-R${selection.round}`;
        if (!wanted.delete(pickId)) continue;
        outcomes.push({ pickId, year: draft.year, pick: selection.pick, teamId: selection.teamId,
          teamName: selection.teamName || this.getTeamById(selection.teamId)?.name, playerId: selection.playerId, player: selection.player, position: selection.pos });
      }
      if (!wanted.size) break;
    }
    return outcomes;
  }

  getDecisionArchiveData(requestedYear) {
    const teamId = this.controlledTeamId;
    const transactions = this.league.transactionLog.filter((entry) =>
      isDecisionTrade(entry) && involvesClub(entry, teamId));
    const lineupChanges = this.league.transactionLog.filter(entry => entry.type === "lineup-order" && entry.teamId === teamId);
    const coachingChanges = this.league.transactionLog.filter(entry => entry.teamId === teamId && isCoachingDecision(entry));
    const architectLedger = architectLedgerForTeam(this.league, teamId, 40);
    const archives = archivedDecisionVolumes(this.league, teamId);
    const drafts = [...this.league.draftHistory, ...this.league.archivedDraftPicks];
    const pending = this.league.pendingDraft;
    if (pending?.selections?.length && !drafts.some((draft) => draft.year === pending.year)) drafts.push(pending);
    const ownDrafts = drafts.filter((draft) => draft.selections?.some((selection) => selection.teamId === teamId));
    const recentYears = [...transactions, ...lineupChanges, ...coachingChanges, ...architectLedger, ...ownDrafts].map((entry) => Number(entry.year));
    const years = [...new Set([...archives.keys(), ...recentYears])]
      .filter((year) => Number.isInteger(year) && year > 0 && year <= this.currentYear)
      .sort((left, right) => right - left);
    const year = years.includes(requestedYear) ? requestedYear : years[0] ?? null;
    const selected = archives.get(year);
    const selectedTransactions = [
      ...(selected?.trades || []).filter((entry) => involvesClub(entry, teamId)),
      ...transactions.filter((entry) => Number(entry.year) === year)
    ];
    const seenLineupRooms = new Set();
    return {
      year,
      years,
      transactions: selectedTransactions.map(entry => ({ ...entry,
        teamAName: entry.teamAName || this.getTeamById(entry.teamA)?.name,
        teamBName: entry.teamBName || this.getTeamById(entry.teamB)?.name })),
      pickOutcomes: this.getTradedPickOutcomes(selectedTransactions),
      lineups: [...(selected?.lineups || []), ...lineupChanges.filter(entry => entry.year === year)]
        .filter(entry => entry.teamId === teamId)
        .sort((left, right) => right.week - left.week || (right.seq || 0) - (left.seq || 0))
        .slice(0, 20)
        .map(entry => {
          const room = `${entry.week}:${entry.phase}:${entry.details?.position}`;
          const superseded = seenLineupRooms.has(room);
          seenLineupRooms.add(room);
          let usage = null;
          if (!superseded && entry.phase === "regular-season") {
            const game = !entry.usage && this.league.gameArchive.find(row => row.year === entry.year && row.week === entry.week && row.seasonType === "regular"
              && (row.homeTeamId === teamId || row.awayTeamId === teamId));
            usage = entry.usage || lineupGameUsage(game, teamId, entry.playerId);
          }
          return { id: entry.id, week: entry.week, playerId: entry.playerId, playerName: entry.playerName,
            position: entry.details?.position, superseded, snaps: usage?.snaps ?? null, gameId: usage?.gameId ?? null };
        }),
      coaching: [...(selected?.coaching || []).filter(entry => entry.teamId === teamId), ...coachingChanges.filter(entry => entry.year === year)]
        .slice(-10).reverse().map(entry => ({
        week: entry.week, role: entry.details?.role, name: entry.details?.name, action: entry.type === "coach-hire" ? "Hired" : "Released"
      })),
      draftHistory: ownDrafts.filter((entry) => Number(entry.year) === year).map((draft) => ({
        year, selections: draft.selections.filter((selection) => selection.teamId === teamId)
      })),
      architectLedger: [
        ...architectLedger.filter((entry) => Number(entry.year) === year),
        ...(selected?.weekly || []).filter((entry) => entry?.teamId === teamId).reverse()
      ]
    };
  }

  getSeasonCalendar(year = this.currentYear) {
    const targetYear = Number(year);
    if (!Number.isFinite(targetYear)) return null;

    const availableYears = new Set([this.currentYear, ...this.league.history.map((entry) => entry.year)]);
    if (!availableYears.has(targetYear)) {
      return {
        year: targetYear,
        availableYears: [...availableYears].sort((a, b) => b - a),
        weeks: [],
        postseason: null,
        superBowl: null
      };
    }

    const weeklyHistory = this.league.weeklyHistory.filter((entry) => entry.year === targetYear);
    const weeklyByWeek = new Map(weeklyHistory.map((entry) => [entry.week, entry]));
    let weeks = [];

    if (targetYear === this.currentYear) {
      weeks = this.seasonSchedule.map((weekBlock) => {
        const historicalWeek = weeklyByWeek.get(weekBlock.week);
        const playedByKey = new Map(
          (historicalWeek?.games || []).map((game) => [weekGameKey(game.homeTeamId, game.awayTeamId), game])
        );
        const games = weekBlock.games.map((game) => {
          const played = playedByKey.get(weekGameKey(game.homeTeamId, game.awayTeamId));
          return {
            homeTeamId: game.homeTeamId,
            awayTeamId: game.awayTeamId,
            played: Boolean(played),
            homeScore: played?.homeScore ?? null,
            awayScore: played?.awayScore ?? null,
            winnerId: played?.winnerId ?? null,
            isTie: played?.isTie ?? false
          };
        });
        const activeTeams = new Set(weekBlock.games.flatMap((game) => [game.homeTeamId, game.awayTeamId]));
        const byeTeams = this.league.teams
          .map((team) => team.id)
          .filter((teamId) => !activeTeams.has(teamId))
          .sort();
        return { week: weekBlock.week, played: Boolean(historicalWeek), games, byeTeams };
      });
    } else {
      const historicalSeason = this.league.history.find((entry) => entry.year === targetYear);
      weeks = (historicalSeason?.weekly || [])
        .map((weekEntry) => ({
          week: weekEntry.week,
          played: true,
          byeTeams: weekEntry.byeTeams || [],
          games: (weekEntry.games || []).map((game) => ({
            homeTeamId: game.homeTeamId,
            awayTeamId: game.awayTeamId,
            played: true,
            homeScore: game.homeScore,
            awayScore: game.awayScore,
            winnerId: game.winnerId,
            isTie: game.isTie
          }))
        }))
        .sort((a, b) => a.week - b.week);
    }

    const historicalSeason = this.league.history.find((entry) => entry.year === targetYear);
    const postseason = targetYear === this.currentYear ? this.latestPostseason?.bracket || null : historicalSeason?.playoffBracket || null;
    const superBowl = targetYear === this.currentYear ? this.latestPostseason?.superBowl || null : historicalSeason?.superBowl || null;

    return {
      year: targetYear,
      currentYear: this.currentYear,
      currentWeek: this.currentWeek,
      availableYears: [...availableYears].sort((a, b) => b - a),
      weeks,
      postseason,
      superBowl
    };
  }

  getPlayerProfile(playerId, { seasonType = "regular" } = {}) {
    const rosterPlayer = this.getPlayerById(playerId, { includeRetired: true });
    const prospect = rosterPlayer ? null : this.league.pendingDraft?.available?.find(player => player.id === playerId);
    const player = rosterPlayer || prospect;
    if (!player) return null;
    const scouting = prospect ? scoutedProspectView(prospect, this.league.pendingDraft.year).scouting : null;
    const visibleOverall = prospect ? (Number.isFinite(scouting?.scoutedOverall) ? scouting.scoutedOverall : null) : player.overall;
    const team = this.getTeamById(player.teamId);
    const roster = team ? this.getTeamPlayersById(player.teamId) : [];
    const normalizedSeasonType = normalizeSeasonType(seasonType, "regular");
    const visiblePotential = prospect ? scouting.scoutedPotential : this.visiblePotential(player);

    const seasonRows = Object.fromEntries(
      TABLE_CATEGORIES.map((category) => [
        category,
        this.statBook
          .getPlayerSeasonTable(category, { seasonType: normalizedSeasonType })
          .filter((row) => row.playerId === playerId)
          .sort((a, b) => b.year - a.year)
      ])
    );

    const career = Object.fromEntries(
      TABLE_CATEGORIES.map((category) => [
        category,
        this.statBook
          .getPlayerCareerTable(category, { seasonType: normalizedSeasonType })
          .find((row) => row.playerId === playerId) || null
      ])
    );

    const profile = {
      player: {
        id: player.id,
        name: player.name,
        teamId: player.teamId,
        teamName: team?.name || player.teamId,
        position: player.position,
        age: player.age,
        heightInches: player.heightInches || null,
        weightLbs: player.weightLbs || null,
        bodyMeasurements: resolvePlayerMeasurements(player),
        // S133 Frame Matters: the body as a scout reads it, against today's
        // league. Built from public measurables only (size and workout).
        bodyProgram: player.bodyProgram || "maintain",
        physicalCard: physicalCard(player, buildFrameNorms(this.league.players || []),
          buildWorkoutNorms([...(this.league.players || []), ...(this.league.pendingDraft?.available || [])])),
        jerseyNumber: player.jerseyNumber ?? null,
        experience: player.experience,
        service: { accrued: playerServiceCount(player, 'accrued'), salaryCredited: playerServiceCount(player, 'credited'), pension: pensionServiceCount(player) },
        overall: visibleOverall,
        ...(prospect ? { isDraftProspect: true, overallIsEstimate: true, scouting, draftYear: this.league.pendingDraft.year } : {}),
        schemeFit: player.schemeFit || null,
        motivation: player.motivation,
        reinjuryRisk: player.reinjuryRisk || 0,
        developmentTrait: prospect ? 'Unknown' : player.developmentTrait,
        potentialRevision: !prospect && (player.status === "retired" || player.teamId === this.controlledTeamId)
          ? player.lastPotentialRevision || null : null,
        potential: visiblePotential,
        // S108 — the runway in growth seasons: offseasons left before the
        // declared development curve turns negative (`GROWTH_WINDOW_MAX_AGE`,
        // the curve's own boundary — not the generation-time headroom constant,
        // which never moves a rating). Projected here so the browser narrative
        // does not re-declare the age.
        developmentHeadroom: !prospect && visiblePotential != null && Number.isFinite(Number(visiblePotential)) && visibleOverall != null ? Number(visiblePotential) - Number(visibleOverall) : null,
        developmentRunwaySeasons: prospect ? null : Math.max(0, GROWTH_WINDOW_MAX_AGE + 1 - Number(player.age || 0)),
        status: prospect ? 'draft-prospect' : player.status,
        rosterSlot: player.rosterSlot,
        designations: player.designations || { ir: false, pup: false, nfi: false, gameDayInactive: false },
        morale: player.morale,
        injury: player.injury,
        suspensionWeeks: player.suspensionWeeks,
        profile: player.profile,
        appearance: playerAppearance(player),
        // Unsigned prospects share the board's neutral presentation strength.
        // The cosmetic definition formula is invertible; using true strength
        // here would disclose a hidden rating despite the empty ratings DTO.
        visualFrame: playerFrame(prospect ? { ...player, ratings: { strength: 70 } } : player),
        ratings: prospect ? {} : player.ratings,
        positionRatingKeys: positionRatingKeys(player.position),
        // Playing style and grouped grades are derived from the ratings above,
        // so an unsigned prospect (whose ratings are hidden) carries neither.
        archetype: prospect ? null : player.archetype || null,
        playingStyle: prospect ? null : playingStyleFor(player.position, player.archetype),
        attributes: prospect ? null : playerAttributeSummary(player.position, player.ratings),
        contract: prospect ? { salary: 0, baseSalary: 0, signingBonus: 0, guaranteed: 0, yearsRemaining: 0 } : normalizeContract(player.contract)
      },
      developmentOutlook: prospect ? { trajectory: 'scouting estimate', headroom: null, fit: null, fitLabel: 'unknown', developmentBonus: 0, focusRatings: [] }
        : buildPlayerDevelopmentOutlook({ ...player, potential: visiblePotential }, team, roster, this.developmentEnvironmentCentres()),
      seasonType: normalizedSeasonType,
      timeline: this.getPlayerTimeline(playerId, { seasonType: normalizedSeasonType })?.timeline || [],
      career,
      seasonRows,
      awardsHistory: this.getPlayerAwards(playerId),
      // S137: who he resembles in today's league, from public facts only. A
      // prospect's ratings are hidden, so a prospect gets none.
      comparables: prospect ? [] : findComparables(player, this.league.players || []),
      eligibleRetiredNumberTeams: this.getEligibleRetiredNumberTeams(playerId),
      transactionHistory: this.getTransactionLog({ playerId, limit: 80 })
    };
    profile.evaluation = buildPositionEvaluation({ ...profile, currentYear: this.currentYear });
    profile.life = playerLifeFor({ player, year: this.currentYear, week: this.currentWeek, phase: this.phase,
      timeline: normalizedSeasonType === "all" ? profile.timeline : this.getPlayerTimeline(playerId, { seasonType: "all" })?.timeline || [],
      awards: profile.awardsHistory, transactions: profile.transactionHistory,
      rehab: prospect ? [] : (this.league.rehabReceipts || []).filter(row => row.playerId === player.id),
      workout: prospect ? scouting?.combine : player.scouting?.combine || player.combine,
      ownsPlayer: !prospect && player.teamId === this.controlledTeamId, isProspect: Boolean(prospect),
      dynamicNarratives: this.getLeagueSettings().enableNarratives !== false });
    profile.life.birthplace = fictionalPlayerBirthplace(player);
    return profile;
  }

  draftUserPick({ playerId }) {
    const draft = this.league.pendingDraft;
    if (!draft || draft.completed || draft.scoutingOnly === true) return { ok: false, error: "No active draft." };
    const teamOnClock = draftTeamOnClock(draft);
    if (teamOnClock !== this.controlledTeamId) return { ok: false, error: "User team is not on the clock." };
    const restrictions = this.getChallengeRestrictions(teamOnClock);
    if (!restrictions.allowTop10PickTrading && draft.currentPick <= 10) {
      return {
        ok: false,
        error: "This challenge mode blocks making selections in the top 10. Trade down or let the CPU resolve the pick.",
        reasonCode: "challenge-top10-picks"
      };
    }
    const round = draftRoundForPick(draft);
    const pickIndex = draft.available.findIndex((prospect) => prospect.id === playerId);
    if (pickIndex < 0) return { ok: false, error: "Prospect not available." };

    const prospect = draft.available.splice(pickIndex, 1)[0];
    prospect.teamId = teamOnClock;
    prospect.contract = rookieContract(round, prospect.overall, this.rng, contractMarketOptions(this.league, prospect));
    prospect.rosterSlot = "active";
    prospect.profile.source = "drafted";
    this.league.players.push(prospect);

    const slot = draftSlotForPick(draft);
    draft.selections.push({
      pick: draft.currentPick,
      round,
      teamId: teamOnClock,
      teamName: this.getTeamById(teamOnClock)?.name,
      originalTeamId: slot?.originalTeamId || teamOnClock,
      acquired: slot?.acquired === true,
      compensatory: slot?.compensatory === true,
      playerId: prospect.id,
      player: prospect.name,
      pos: prospect.position,
      overall: prospect.overall,
      potential: prospect.potential,
      scoutedOverall: prospect.scouting?.scoutedOverall ?? null,
      userSelected: true
    });
    this.consumeDraftPick(slot);
    draft.currentPick += 1;
    if (draft.currentPick > draft.totalPicks || draft.available.length === 0) draft.completed = true;
    this.statBook.reindexPlayers();
    this.rebuildLookupIndexes();
    return { ok: true, selection: draft.selections[draft.selections.length - 1], draft };
  }

  runCpuDraft({ picks = 9999, untilUserPick = true } = {}) {
    const draft = this.league.pendingDraft;
    if (!draft || draft.completed || draft.scoutingOnly === true) return { ok: false, error: "No active draft." };
    let completed = 0;
    while (!draft.completed && completed < picks) {
      const teamOnClock = draftTeamOnClock(draft);
      if (!teamOnClock) {
        draft.completed = true;
        break;
      }
      if (untilUserPick && teamOnClock === this.controlledTeamId) {
        const restrictions = this.getChallengeRestrictions(teamOnClock);
        if (restrictions.allowTop10PickTrading || draft.currentPick > 10) break;
      }
      const round = draftRoundForPick(draft);

      const needs = this.getRosterNeedSummary(teamOnClock)
        .filter((item) => item.delta < 0)
        .sort((a, b) => a.delta - b.delta);
      const needMap = new Map(needs.map((item) => [item.position, Math.abs(item.delta)]));
      const heldRooms = new Map();
      // A retained practice player is real competition for a development
      // place, not invisible depth. The active need boost remains separate.
      for (const player of teamPlayersAll(this.league, teamOnClock)) {
        const room = heldRooms.get(player.position) || [];
        room.push(player);
        heldRooms.set(player.position, room);
      }

      // One archetype read per pick (real roster, rating and cap), CPU clubs only.
      const isUserClub = teamOnClock === this.controlledTeamId;
      const clubArchetype = isUserClub ? null : deriveSessionGmArchetype(this, teamById(this.league, teamOnClock)).label;
      // The club drafts on what its scouts believe, never on the true rating
      // (src/engine/cpuDraftScouting.js). A CPU club's read is derived from the
      // league identity, the club and the prospect, so it draws nothing from
      // the session stream and persists nothing. A delegated pick for the
      // user's club reads exactly what the user's own board shows: the private
      // evaluation where points were spent, the public baseline otherwise.
      const leagueKey = this.league.leagueId || this.league.franchiseId || ensureLeagueIdentity(this.league) || "league";
      const scoutAccuracy = isUserClub ? null : clubScoutingAccuracy({
        leagueKey,
        teamId: teamOnClock,
        scoutingWeeklyBonus: teamWorldStateModifiers(teamById(this.league, teamOnClock), teamPlayersAll(this.league, teamOnClock)).scoutingWeeklyBonus
      });
      const userEvaluations = isUserClub ? this.league.scouting?.teams?.[teamOnClock]?.evaluations || {} : null;
      let bestIndex = 0;
      let bestScore = -Infinity;
      for (let i = 0; i < draft.available.length; i += 1) {
        const prospect = draft.available[i];
        const needBoost = (needMap.get(prospect.position) || 0) * 13;
        const room = heldRooms.get(prospect.position) || [];
        const plannedDepth = FULL_ROSTER_TEMPLATE[prospect.position] || 2;
        const publicPotential = scoutedPotential(prospect, draft.year);
        const read = isUserClub
          ? {
              overall: Number(userEvaluations[prospect.id] ?? prospect.scouting?.scoutedOverall ?? prospect.overall),
              potential: Number(publicPotential ?? prospect.potential)
            }
          : clubScoutedRead({ prospect, leagueKey, teamId: teamOnClock, draftYear: draft.year, accuracy: scoutAccuracy, publicPotential });
        // The roster is sorted best-first. Penalize a filled room only when
        // this prospect does not improve its last planned place. This is a
        // soft CPU preference, never a position eligibility ban: upgrades and
        // a specialist-only remaining board still remain draftable.
        const depthPenalty = room.length >= plannedDepth
          && read.overall <= room[plannedDepth - 1].overall ? 18 : 0;
        const projectionBonus = Math.max(0, 9 - (prospect.scouting?.projectedRound || 9)) * 2;
        // Believed overall, headroom and age, tilted by the club's GM archetype.
        const readValue = draftReadValue({ read, age: prospect.age, archetypeLabel: clubArchetype });
        const score = readValue + needBoost + projectionBonus - depthPenalty + this.rng.int(-4, 4);
        if (!Number.isFinite(score)) {
          throw new TypeError(`runCpuDraft: non-finite draft score for ${prospect.id} (${teamOnClock})`);
        }
        if (score > bestScore) {
          bestScore = score;
          bestIndex = i;
        }
      }
      const pickIndex = Math.max(0, bestIndex);

      const prospect = draft.available.splice(pickIndex, 1)[0];
      if (!prospect) {
        draft.completed = true;
        break;
      }
      prospect.teamId = teamOnClock;
      prospect.contract = rookieContract(round, prospect.overall, this.rng, contractMarketOptions(this.league, prospect));
      prospect.rosterSlot = "active";
      prospect.profile.source = "drafted";
      this.league.players.push(prospect);

      const slot = draftSlotForPick(draft);
      draft.selections.push({
        pick: draft.currentPick,
        round,
        teamId: teamOnClock,
        teamName: this.getTeamById(teamOnClock)?.name,
        originalTeamId: slot?.originalTeamId || teamOnClock,
        acquired: slot?.acquired === true,
        compensatory: slot?.compensatory === true,
        playerId: prospect.id,
        player: prospect.name,
        pos: prospect.position,
        overall: prospect.overall,
        potential: prospect.potential,
        scoutedOverall: prospect.scouting?.scoutedOverall ?? null,
        userSelected: false
      });
      this.consumeDraftPick(slot);
      draft.currentPick += 1;
      completed += 1;
      if (draft.currentPick > draft.totalPicks || draft.available.length === 0) draft.completed = true;
    }
    this.statBook.reindexPlayers();
    this.rebuildLookupIndexes();
    return { ok: true, completedPicks: completed, draft };
  }

  consumeDraftPick(slot) {
    if (!slot?.pickId) return false;
    const pick = this.getDraftPickById(slot.pickId);
    if (!pick || pick.consumed === true) return false;
    pick.consumed = true;
    pick.consumedYear = slot.round != null ? this.currentYear : this.currentYear;
    return true;
  }

  getDraftAuthority() {
    const draft = this.league.pendingDraft;
    if (!draft || draft.scoutingOnly === true) return null;
    const teamOnClock = draft.completed ? null : draftTeamOnClock(draft);
    const slot = draft.completed ? null : draftSlotForPick(draft);
    return {
      year: draft.year,
      currentPick: draft.currentPick,
      totalPicks: draft.totalPicks,
      completed: draft.completed,
      orderSource: draft.orderSource || "standings-fallback",
      round: draft.completed ? null : draftRoundForPick(draft),
      pickAcquired: slot?.acquired === true,
      pickCompensatory: slot?.compensatory === true,
      pickOriginalTeamId: slot?.originalTeamId || teamOnClock,
      teamOnClock,
      controlledTeamOnClock: Boolean(teamOnClock && teamOnClock === this.controlledTeamId),
      userActionRequired: Boolean(teamOnClock && teamOnClock === this.controlledTeamId),
      controlledSelections: (draft.selections || []).filter((selection) => selection.teamId === this.controlledTeamId).slice(-3).reverse()
    };
  }

  activePlayerOnTeam(playerId, teamId) {
    // Indexed lookup (S62): replaces repeated full-array linear scans.
    const player = this.getPlayerById(playerId);
    return player && player.teamId === teamId && player.status === "active" ? player : null;
  }

  getDashboardState() {
    const controlledTeam = this.getControlledTeam();
    // Hall scoring is the dominant multi-year dashboard cost. Score each
    // retired player once, then share that exact candidate authority between
    // the history and ballot projections.
    const hallOfFameCandidates = this.getHallOfFameCandidates();
    const injuryModifierCache = new Map();
    const dashboardInjuryModifiers = (teamId) => {
      if (injuryModifierCache.has(teamId)) return injuryModifierCache.get(teamId);
      const team = teamById(this.league, teamId);
      const modifiers = teamWorldStateModifiers(team, team ? teamPlayersAll(this.league, teamId) : []);
      injuryModifierCache.set(teamId, modifiers);
      return modifiers;
    };
    // S109: the archive holds finished seasons only; in-season standings read
    // the live team records through the same row shape.
    const archivedRows = this.statBook.getTeamSeasonTable({ year: this.currentYear });
    const currentRows = archivedRows.length ? archivedRows : this.statBook.getLiveTeamSeasonTable(this.currentYear);
    const standingsRows = currentRows
      .slice(0, 32)
      .map((row) => ({ ...row, isControlledTeam: row.team === this.controlledTeamId }));

    const calibrationSnapshot = this.lastCalibrationReport
      ? Object.fromEntries(
          Object.entries(this.lastCalibrationReport.positions).map(([position, details]) => [
            position,
            {
              adjustedPlayers: details.adjustedPlayers,
              averages: Object.fromEntries(
                Object.entries(details.metrics || {}).map(([metric, values]) => [metric, values.postAverage])
              )
            }
          ])
        )
      : null;

    const postseasonProgress = this.getPostseasonProgress();
    const postseasonSchedule = postseasonProgress?.nextGame
      ? { week: this.currentWeek, games: [postseasonProgress.nextGame], byeTeams: [] }
      : null;
    // S102 — whether the controlled team plays this week is a fact the engine
    // owns, so it is answered here rather than inferred from whatever the
    // client happens to have cached. `renderSchedule` derived it from
    // `state.scheduleCache[week]`, which is cold on the exact path that needed
    // it (composing the weekly command), so the plan composer demanded a tactic
    // for a week with no opponent and returned no feedback for it.
    const controlledOnBye = Boolean(
      this.phase === "regular-season" &&
        this.controlledTeamId &&
        (this.getScheduleWeek(this.currentWeek)?.byeTeams || []).includes(this.controlledTeamId)
    );
    // One season-table read per category feeds both the leader strips and the
    // league lens (S113), instead of re-scanning every player per consumer.
    const seasonTables = {
      passing: this.statBook.getPlayerSeasonTable("passing", { year: this.currentYear }),
      rushing: this.statBook.getPlayerSeasonTable("rushing", { year: this.currentYear }),
      receiving: this.statBook.getPlayerSeasonTable("receiving", { year: this.currentYear }),
      defense: this.statBook.getPlayerSeasonTable("defense", { year: this.currentYear })
    };
    const dashboard = {
      controlledOnBye,
      game: GAME_NAME,
      franchiseId: `fa-${this.rngStreams?.baseSeed ?? this.startYear}-${this.controlledTeamId}`,
      startYear: this.startYear,
      phase: this.phase,
      currentYear: this.currentYear,
      currentWeek: this.currentWeek,
      postseasonProgress,
      seasonsSimulated: this.seasonsSimulated,
      controlledTeamId: this.controlledTeamId,
      controlledTeam: controlledTeam
        ? {
            ...toTeamIdentity(controlledTeam),
            offenseRating: controlledTeam.offenseRating,
            defenseRating: controlledTeam.defenseRating,
            overallRating: controlledTeam.overallRating,
            coaching: controlledTeam.coaching,
            scheme: controlledTeam.scheme,
            schemeIdentity: controlledTeam.schemeIdentity || null,
            strategyProfile: controlledTeam.strategyProfile || "balanced",
            cultureProfile: controlledTeam.cultureProfile || null,
            weeklyPlan: controlledTeam.weeklyPlan || null,
            situationalCalls: normalizeSituationalCalls(controlledTeam.situationalCalls),
            chemistry: controlledTeam.chemistry || 70,
            owner: controlledTeam.owner || null
          }
        : null,
      cap: this.getTeamCapSummary(this.controlledTeamId),
      settings: this.getLeagueSettings(),
      eraProfile: this.getEraProfile(),
      offseasonPipeline: this.getOffseasonPipeline(),
      // S108 — the latest offseason development report, kept on the league so
      // it survives the season it describes (the pipeline is reset when the
      // year moves on and a save is reloaded).
      developmentReport: this.league.developmentReport || null,
      freeAgencyWindow: this.getFreeAgencyWindow(),
      rosterShortfall: this.league.rosterShortfall || null,
      rosterNeeds: this.getRosterNeedSummary(this.controlledTeamId),
      contractTools: {
        expiring: this.listExpiringContracts(this.controlledTeamId),
        tagEligible: this.listFranchiseTagCandidates(this.controlledTeamId),
        optionEligible: this.listFifthYearOptionCandidates(this.controlledTeamId)
      },
      scouting: this.getScoutingBoard({ teamId: this.controlledTeamId, limit: 40 }),
      startScenarioReceipt: this.league.startScenarioReceipt || null,
      openingContractProgress: this.getOpeningContractProgress(),
      narrativeLog: (this.league.narrativeLog || []).slice(0, 30),
      continuityThreads: getOpenThreads(this.league),
      depthChartSnapShare: this.getDepthChartSnapShare(this.controlledTeamId),
      draftPickAssets: this.getDraftPickAssets(this.controlledTeamId),
      compPicks: this.getCompensatoryPicks({ teamId: this.controlledTeamId }),
      news: this.getNewsFeed({ limit: 20 }),
      eventLog: this.getEventLog({ limit: 30 }),
      latestGmDecision: latestGmDecision(this.league),
      gmCommitments: getGmCommitmentState(this.league, this.controlledTeamId),
      ownerConfidence: getOwnerConfidenceSummary(teamById(this.league, this.controlledTeamId)),
      gmCareer: this.getGmCareerState(),
      observability: this.getObservability(),
      calibrationJobs: this.listCalibrationJobs(10),
      teams: this.league.teams.map(toDashboardTeam),
      champions: this.league.champions.slice(-20),
      awards: this.league.awards.slice(-20),
      hallOfFame: this.getHallOfFameHistory({ candidates: hallOfFameCandidates }).slice(0, 120),
      hallOfFameBallot: this.getHallOfFameBallot({
        limit: 12,
        refresh: false,
        candidates: hallOfFameCandidates
      }),
      seasonAwardsStage: this.phase === "season-awards" ? this.pendingSeasonWrap : null,
      gmStewardshipReports: (this.league.gmStewardshipReports || []).slice(-5).reverse(),
      latestStandings: standingsRows,
      latestWeekResults: this.weekResultsCurrentSeason.slice(-1)[0] || null,
      latestTacticalFilm: (this.league.tacticalFilmLog || []).find((entry) => entry.teamId === this.controlledTeamId) || null,
      tacticalFilmLedger: (this.league.tacticalFilmLog || []).filter((entry) => entry.teamId === this.controlledTeamId).slice(0, 12),
      coachingLineage: this.services.coaching.getTeamView(this.controlledTeamId),
      architectLedger: architectLedgerForTeam(this.league, this.controlledTeamId, 40),
      draftHistory: (this.league.draftHistory || []).map((draft) => ({
        ...draft,
        selections: (draft.selections || []).filter((selection) => selection.teamId === this.controlledTeamId)
      })).filter((draft) => draft.selections.length).slice(0, 12),
      architectThesis: this.getArchitectThesisReview(),
      recentBoxScores: this.getRecentBoxScores(this.controlledTeamId, 8),
      injuryReport: getInjuryReport(this.league, null, {
        getTeamModifiers: dashboardInjuryModifiers
      }).slice(0, 80),
      latestRehabReceipt: (this.league.rehabReceipts || [])[0] || null,
      suspensionReport: this.league.players
        .filter((player) => player.status === "active" && (player.suspensionWeeks || 0) > 0)
        .slice(0, 50)
        .map((player) => ({
          playerId: player.id,
          player: player.name,
          teamId: player.teamId,
          pos: player.position,
          suspensionWeeks: player.suspensionWeeks
        })),
      waiverWire: (this.league.waiverWire || []).map((entry) => {
        const player = this.getPlayerById(entry.playerId);
        return {
          ...entry,
          id: entry.playerId,
          player: player?.name || "Unavailable player",
          pos: player?.position || "—",
          overall: Number.isFinite(Number(player?.overall)) ? Number(player.overall) : null,
          potential: Number.isFinite(Number(this.visiblePotential(player))) ? Number(this.visiblePotential(player)) : null
        };
      }),
      leaders: {
        passing: topRows(seasonTables.passing, 15),
        rushing: topRows(seasonTables.rushing, 15),
        receiving: topRows(seasonTables.receiving, 15)
      },
      currentWeekSchedule: postseasonSchedule || this.getScheduleWeek(this.currentWeek),
      nextWeekSchedule: this.getScheduleWeek(this.currentWeek + 1),
      records: this.statBook.getRecords(),
      lastCalibrationReport: this.lastCalibrationReport,
      lastCalibrationSnapshot: calibrationSnapshot,
      lastRealismVerificationReport: this.lastRealismVerificationReport,
      realismVerificationHistory: this.realismVerificationHistory,
      draft: this.getDraftAuthority()

    };
    // S62 payload-parity root fix: the world-state layers the browser adapter
    // used to bolt on via getAugmentedState now live in the one authority, so
    // server and static play serve the same dashboard shape on the same route.
    const capSummary = this.controlledTeamId ? this.getTeamCapSummary(this.controlledTeamId) : null;
    const rosterRows = this.controlledTeamId ? this.getRoster(this.controlledTeamId) : [];
    const fanSentimentData = this.controlledTeamId
      ? (() => {
          const sentiment = getFanSentiment(this.league, this.controlledTeamId);
          return { ...sentiment, label: fanApprovalLabel(sentiment.approval) };
        })()
      : null;
    dashboard.franchiseLore = this.league.franchiseLore || [];
    dashboard.firstSeasonEvidence = {
      year: this.startYear,
      playerFreeAgentSignings: (this.league.transactionLog || [])
        .filter((row) => row.type === "fa-signing" && row.teamId === this.controlledTeamId &&
          row.year === this.startYear && row.details?.submittedYear === this.startYear &&
          row.details?.origin === "player" && row.details?.offerId)
        .slice(-8)
        .map((row) => ({ transactionId: row.id, offerId: row.details.offerId,
          playerId: row.playerId, teamId: row.teamId, year: row.year, origin: "player" }))
    };
    dashboard.leagueLens = buildLeagueLens({
      standings: standingsRows,
      teams: dashboard.teams,
      latestWeek: dashboard.latestWeekResults,
      // Records and award races are regular-season measures; once playoffs start the
      // "all" tables would credit postseason games to a regular-season record.
      leaders: this.phase === "regular-season" ? seasonTables : {
        passing: this.statBook.getPlayerSeasonTable("passing", { year: this.currentYear, seasonType: "regular" }),
        rushing: this.statBook.getPlayerSeasonTable("rushing", { year: this.currentYear, seasonType: "regular" }),
        receiving: this.statBook.getPlayerSeasonTable("receiving", { year: this.currentYear, seasonType: "regular" }),
        defense: this.statBook.getPlayerSeasonTable("defense", { year: this.currentYear, seasonType: "regular" })
      },
      recordBook: this.getSeasonRecordBook(),
      year: this.currentYear,
      week: this.currentWeek
    });
    dashboard.operatingStatement = this.controlledTeamId
      ? buildOperatingStatement(teamById(this.league, this.controlledTeamId), this.league.teams)
      : null;
    dashboard.newsLog = this.league.newsLog || [];
    dashboard.coachingTree = this.league.coachingTree || null;
    dashboard.gmLegacy = this.league.gmLegacy
      ? {
          ...computeGmLegacyScore(this.league.gmLegacy),
          persona: getGmPersonaArc(this.league.gmLegacy),
          reputation: buildGmReputationProfile(this.league.gmLegacy)
        }
      : null;
    dashboard.rivalries = this.league.rivalries || {};
    dashboard.combineResults = this.league.combineResults || [];
    dashboard.capAlerts = getCapAlerts(capSummary, rosterRows, this.currentYear);
    dashboard.activeInjuries = rosterRows
      .filter((row) => row.injuryStatus && row.injuryStatus !== "healthy" && row.injuryWeeksRemaining > 0)
      .map((row) => ({
        playerId: row.id || row.playerId,
        name: row.name,
        pos: row.position || row.pos,
        status: row.injuryStatus,
        weeksRemaining: row.injuryWeeksRemaining || 0,
        severity: row.injurySeverity || "minor"
      }));
    dashboard.fanSentiment = fanSentimentData;
    return {
      ...dashboard,
      gmDecisionQueue: enrichGmDecisionQueue(
        this,
        generateGmDecisions(dashboard, { ledger: this.league.gmDecisionLedger })
      ),
      pressRoom: this.getPressRoom()
    };
  }

  getArchitectThesisReview() {
    const portfolio = buildArchitectMasteryPortfolio(this.league, this.controlledTeamId);
    const thesis = getArchitectThesis(this.league, this.controlledTeamId);
    return {
      ...thesis,
      review: buildArchitectFocusReview({
        thesis,
        portfolio,
        year: this.currentYear,
        week: this.currentWeek,
        phase: this.phase
      })
    };
  }

  setArchitectThesis(input = {}) {
    const portfolio = buildArchitectMasteryPortfolio(this.league, this.controlledTeamId);
    const focusBaseline = Object.prototype.hasOwnProperty.call(input, "focusPathId")
      ? captureArchitectFocusBaseline(portfolio, input.focusPathId, {
          year: this.currentYear,
          week: this.currentWeek,
          phase: this.phase
        })
      : undefined;
    const result = setArchitectThesis(this.league, {
      ...input,
      teamId: this.controlledTeamId,
      year: this.currentYear,
      week: this.currentWeek,
      focusBaseline
    });
    return result.ok ? { ...result, thesis: this.getArchitectThesisReview() } : result;
  }

  getInjurySalaryClaims(teamId = this.controlledTeamId) {
    return (this.league.injurySalaryClaims || []).filter(claim => claim.teamId === teamId)
      .map(claim => previewInjuryClaimNegotiation(this.league, { teamId, claimId: claim.claimId }));
  }

  offerInjurySalaryClaim(args) {
    return offerInjuryClaimSettlement(this.league, args);
  }

  getRoster(teamId = this.controlledTeamId, { evaluation = false, portraits = false } = {}) {
    return this.getTeamPlayersById(teamId).map((player) => ({
      id: player.id,
      name: player.name,
      pos: player.position,
      age: player.age,
      heightInches: player.heightInches || null,
      weightLbs: player.weightLbs || null,
      experience: player.experience,
      overall: player.overall,
      potential: this.visiblePotential(player),
      schemeFit: player.schemeFit,
      morale: player.morale,
      motivation: player.motivation,
      reinjuryRisk: Number((player.reinjuryRisk || 0).toFixed(2)),
      devTrait: player.developmentTrait,
      archetype: player.archetype || null,
      playingStyle: playingStyleFor(player.position, player.archetype),
      attributes: playerAttributeSummary(player.position, player.ratings),
      ...(evaluation && { keyRatings: positionEvaluationRatings(player.position, player.ratings) }),
      ...(portraits && { appearance: playerAppearance(player) }),
      rosterSlot: player.rosterSlot,
      reserveStatus: describeReserveReturn(this.league, player, { ...reserveContextForSession(this), practiceSettings: this.getLeagueSettings() }),
      standardElevation: player.rosterSlot === 'practice' || player.standardElevations ? {
        pending: pendingStandardElevation(player) ? structuredClone(pendingStandardElevation(player)) : null,
        remainingRegular: Math.max(0, 3 - (player.standardElevations?.games || []).filter(row =>
          row.teamId === teamId && row.game.year === this.currentYear && row.game.seasonType === 'regular'
          && row.cycle === (player.standardElevations?.cycles?.[teamId] || 0)).length)
      } : null,
      designations: player.designations || { ir: false, pup: false, nfi: false, gameDayInactive: false },
      injury: player.injury,
      suspensionWeeks: player.suspensionWeeks,
      contract: normalizeContract(player.contract)
    }));
  }

  getRosterWindowMap(teamId = this.controlledTeamId) {
    return buildRosterWindowMap(this.getRoster(teamId), PLAYER_DEVELOPMENT_PROFILE);
  }

  getFreeAgents({ position = null, limit = 200, minOverall = null, maxAge = null, minAge = null } = {}) {
    const safeLimit = normalizeCount(limit, 1, 500, 200);
    return this.league.players
      .filter((player) => player.status === "active" && (player.teamId === "FA" || player.teamId === "WAIVER"))
      .filter((player) => (position ? player.position === position : true))
      .filter((player) => (minOverall == null ? true : player.overall >= minOverall))
      .filter((player) => (maxAge == null ? true : player.age <= maxAge))
      .filter((player) => (minAge == null ? true : player.age >= minAge))
      .sort((a, b) => b.overall - a.overall)
      .slice(0, safeLimit)
      .map((player) => ({
        id: player.id,
        name: player.name,
        pos: player.position,
        age: player.age,
        heightInches: player.heightInches || null,
        weightLbs: player.weightLbs || null,
        overall: player.overall,
        potential: this.visiblePotential(player),
        schemeFit: player.schemeFit || null,
        devTrait: player.developmentTrait,
        practiceWeeklySalary: practiceSalaryForSeason(financialYearForLeague(this.league), practiceEligibilityGroup(player).group).minimum,
        source: player.teamId === "WAIVER" ? "waiver" : "free-agent"
      }));
  }

  getPositionMaxAge(position) {
    return POSITION_MAX_AGE_LIMITS[position] || 40;
  }

  getRetiredPlayers({ position = null, limit = 200, minOverall = null, maxAge = null, minAge = null } = {}) {
    const safeLimit = normalizeCount(limit, 1, 1000, 200);
    return this.league.retiredPlayers
      .filter((player) => (position ? player.position === position : true))
      .filter((player) => (minOverall == null ? true : player.overall >= minOverall))
      .filter((player) => (maxAge == null ? true : player.age <= maxAge))
      .filter((player) => (minAge == null ? true : player.age >= minAge))
      .sort((a, b) => (b.retiredYear || 0) - (a.retiredYear || 0) || b.overall - a.overall)
      .slice(0, safeLimit)
      .map((player) => ({
        id: player.id,
        name: player.name,
        pos: player.position,
        age: player.age,
        overall: player.overall,
        potential: this.visiblePotential(player),
        retiredYear: player.retiredYear,
        maxAge: this.getPositionMaxAge(player.position),
        seasonsPlayed: player.seasonsPlayed || 0,
        canOverride: (player.age || 0) <= this.getPositionMaxAge(player.position)
      }));
  }

  searchPlayers({ query = "", limit = 20, includeRetired = true } = {}) {
    const needle = String(query || "").trim().toLowerCase();
    if (!needle) return [];
    const safeLimit = normalizeCount(limit, 1, 100, 20);
    const rankPlayer = (player) => {
      const name = String(player.name || "").toLowerCase();
      if (name === needle) return 0;
      if (name.startsWith(needle)) return 1;
      const parts = name.split(/\s+/);
      if (parts.some((part) => part.startsWith(needle))) return 2;
      return 3;
    };
    return [
      ...[...this.getLookupIndexes().playersById.values()].map((player) => ({ ...player, __retired: false })),
      ...(includeRetired ? [...this.getLookupIndexes().retiredPlayersById.values()].map((player) => ({ ...player, __retired: true })) : [])
    ]
      .filter((player) => String(player.name || "").toLowerCase().includes(needle))
      .sort((a, b) => {
        const rankDiff = rankPlayer(a) - rankPlayer(b);
        if (rankDiff !== 0) return rankDiff;
        return (b.overall || 0) - (a.overall || 0);
      })
      .slice(0, safeLimit)
      .map((player) => ({
        id: player.id,
        name: player.name,
        pos: player.position,
        age: player.age,
        overall: player.overall,
        potential: this.visiblePotential(player),
        teamId: player.__retired ? "RET" : player.teamId,
        status: player.__retired ? "retired" : player.teamId === "WAIVER" ? "waiver" : player.teamId === "FA" ? "free-agent" : "active",
        retiredYear: player.retiredYear || null
      }));
  }

  overrideRetirement({
    playerId,
    teamId = this.controlledTeamId,
    minWinningPct = null,
    forceSign = true
  } = {}) {
    const idx = this.league.retiredPlayers.findIndex((player) => player.id === playerId);
    if (idx < 0) return { ok: false, error: "Retired player not found." };
    const player = this.league.retiredPlayers[idx];
    const maxAge = this.getPositionMaxAge(player.position);
    if ((player.age || 0) > maxAge) {
      return { ok: false, error: `Cannot override retirement: ${player.position} max age is ${maxAge}.` };
    }

    const destinationTeam = forceSign && teamById(this.league, teamId) ? teamId : "FA";
    if (destinationTeam !== "FA") {
      const restrictions = this.getChallengeRestrictions(destinationTeam);
      if (!restrictions.allowUserFreeAgency) {
        return {
          ok: false,
          error: "This challenge mode disables user retirement overrides that force a comeback signing.",
          reasonCode: "challenge-free-agency"
        };
      }
    }
    if (destinationTeam !== "FA" && activeRosterPlayers(this.league, destinationTeam).length >= MAX_ACTIVE_ROSTER) {
      return { ok: false, error: "Destination team active roster is full (53)." };
    }

    const overrideMinWinningPct = clamp(
      Number(minWinningPct ?? this.getLeagueSettings().retirementOverrideMinWinningPct ?? 0.55),
      0.3,
      0.9
    );

    let contract = normalizeContract(player.contract);
    if (destinationTeam !== "FA") {
      contract = buildContract({
        overall: player.overall,
        years: 1,
        salary: Math.max(1_200_000, Math.round((player.overall || 70) * 140_000)),
        minSalary: CONTRACT_RULES.minSalary,
        ...contractMarketOptions(this.league, player),
        rng: this.rng
      });
      if (this.getTeamCapSummary(destinationTeam).capSpace < contract.capHit) {
        return { ok: false, error: "Destination team lacks cap space for a comeback contract." };
      }
    } else {
      contract = {
        salary: 0,
        yearsRemaining: 0,
        capHit: 0,
        baseSalary: 0,
        signingBonus: 0,
        guaranteed: 0,
        deadCapRemaining: 0,
        restructureCount: 0
      };
    }

    this.league.retiredPlayers.splice(idx, 1);
    player.status = "active";
    player.retiredYear = null;
    player.teamId = destinationTeam;
    player.contract = contract;
    player.rosterSlot = destinationTeam === "FA" ? "active" : "active";
    player.retirementOverride = {
      active: true,
      minWinningPct: overrideMinWinningPct,
      teamId: destinationTeam === "FA" ? null : destinationTeam,
      createdYear: this.currentYear
    };
    if (!player.designations || typeof player.designations !== "object") {
      player.designations = { ir: false, pup: false, nfi: false, gameDayInactive: false };
    }
    this.league.players.push(player);
    recalculateAllTeamRatings(this.league);
    this.statBook.reindexPlayers();

    this.logTransaction({
      type: "retirement-override",
      teamId: destinationTeam,
      playerId: player.id,
      playerName: player.name,
      details: {
        teamId: destinationTeam,
        minWinningPct: overrideMinWinningPct
      }
    });
    this.logNews(`${player.name} came out of retirement`, {
      teamId: destinationTeam === "FA" ? null : destinationTeam,
      playerId: player.id
    });

    return {
      ok: true,
      player: {
        id: player.id,
        name: player.name,
        teamId: player.teamId,
        pos: player.position,
        age: player.age,
        overall: player.overall,
        potential: this.visiblePotential(player),
        contract: normalizeContract(player.contract),
        retirementOverride: player.retirementOverride
      }
    };
  }

  getFreeAgencyMarket({ teamId = this.controlledTeamId, limit = 60 } = {}) {
    const safeLimit = normalizeCount(limit, 5, 200, 60);
    const freeAgents = this.getFreeAgents({ limit: safeLimit });
    const allOffers = this.league.freeAgencyMarket?.offers || [];
    const offers = allOffers.filter((offer) => offer.teamId === teamId);
    // Rival pursuit is visible as counts only — terms stay private until the
    // market resolves (the outbid receipt reveals the winning bid).
    const pursuit = {};
    for (const offer of allOffers) {
      if (offer.teamId === teamId) continue;
      pursuit[offer.playerId] = (pursuit[offer.playerId] || 0) + 1;
    }
    return {
      phase: this.phase,
      stage: this.league.freeAgencyMarket?.stage || "open-market",
      teamId,
      offers,
      pursuit,
      premiumOverall: PREMIUM_FA_OVERALL,
      freeAgents
    };
  }

  submitFreeAgencyOffer({ teamId, playerId, years = 2, salary = null, initiator = "player" }) {
    if (!Number.isInteger(Number(years)) || Number(years) < 1 || Number(years) > CONTRACT_RULES.maxYears
      || (salary !== null && (salary === '' || !Number.isFinite(Number(salary)) || Number(salary) <= 0))) {
      return { ok: false, error: 'Contract requires an integer term of 1–5 years and a finite positive salary.' };
    }
    if (!teamById(this.league, teamId)) return { ok: false, error: "Invalid team." };
    const restrictions = this.getChallengeRestrictions(teamId);
    if (!restrictions.allowUserFreeAgency) {
      return { ok: false, error: "This challenge mode disables user free-agent offers.", reasonCode: "challenge-free-agency" };
    }
    const player = this.league.players.find(
      (entry) =>
        entry.id === playerId &&
        entry.status === "active" &&
        (entry.teamId === "FA" || entry.teamId === "WAIVER")
    );
    if (!player) return { ok: false, error: "Player not in free agency pool." };
    const proposedYears = clamp(Math.round(Number(years || 2)), 1, 5);
    const proposedSalary = Math.max(
      contractBaseMinimum(contractMarketOptions(this.league, player), proposedYears),
      Math.round(Number(salary ?? marketSalaryForOverall(player.overall, contractMarketOptions(this.league, player))))
    );
    const expectedCap = Math.round(proposedSalary * 0.92);
    if (this.getTeamCapSummary(teamId).capSpace < expectedCap) {
      return { ok: false, error: "Insufficient cap space for this offer." };
    }
    if (!this.league.freeAgencyMarket || typeof this.league.freeAgencyMarket !== "object") {
      this.league.freeAgencyMarket = { stage: "open-market", offers: [] };
    }
    const offers = this.league.freeAgencyMarket.offers || [];
    const existingIndex = offers.findIndex((offer) => offer.teamId === teamId && offer.playerId === playerId);
    const gmBenefits = teamId === this.controlledTeamId ? getGmBenefits(this.league.gmLegacy) : null;
    const payload = {
      id: `OFF-${this.currentYear}-${this.currentWeek}-${teamId}-${playerId}`,
      origin: initiator === "player" && teamId === this.controlledTeamId ? "player" : "cpu",
      submittedYear: this.currentYear,
      teamId,
      playerId,
      playerName: player.name,
      years: proposedYears,
      salary: proposedSalary,
      expectedCap,
      legacyMarketBonus: Number(gmBenefits?.freeAgencyOfferBonus || 0),
      legacyBenefit: gmBenefits?.freeAgencyOfferBonus
        ? {
            id: "fa_discount",
            label: "Destination pull",
            marketScoreBonus: gmBenefits.freeAgencyOfferBonus
          }
        : null
    };
    if (existingIndex >= 0) offers[existingIndex] = payload;
    else offers.push(payload);
    this.league.freeAgencyMarket.offers = offers;
    this.logTransaction({
      type: "fa-offer",
      teamId,
      playerId,
      playerName: player.name,
      details: { years: proposedYears, salary: proposedSalary }
    });
    return { ok: true, offer: payload };
  }

  submitCpuFreeAgencyOffers({ maxOffers = 6, poolSize = 10 } = {}) {
    // Rival front offices bid on premium free agents through the same market
    // the player uses. Deterministic (session RNG), bounded, archetype-shaped.
    const premium = this.league.players
      .filter(
        (player) =>
          player.status === "active" &&
          player.teamId === "FA" &&
          (player.overall || 0) >= PREMIUM_FA_OVERALL
      )
      .sort((a, b) => (b.overall || 0) - (a.overall || 0) || String(a.id).localeCompare(String(b.id)))
      .slice(0, normalizeCount(poolSize, 1, 120, 10));

    // One pass over the league instead of one pass per (candidate × team). The
    // in-season call only ever considered 10 names so the nested scan was
    // survivable; the S67 offseason window puts a real free-agent class through
    // here and it is not.
    const bestAtPositionByTeam = new Map();
    for (const row of this.league.players) {
      if (row.status !== "active") continue;
      if ((row.rosterSlot || "active") !== "active") continue;
      let byPosition = bestAtPositionByTeam.get(row.teamId);
      if (!byPosition) {
        byPosition = new Map();
        bestAtPositionByTeam.set(row.teamId, byPosition);
      }
      const current = byPosition.get(row.position) || 0;
      if ((row.overall || 0) > current) byPosition.set(row.position, row.overall || 0);
    }

    let submitted = 0;
    for (const player of premium) {
      if (submitted >= maxOffers) break;
      const bidders = this.league.teams
        .filter((team) => !managementExclusions(this, { freeAgency: true }).includes(team.id))
        .map((team) => {
          const bestAtPosition = bestAtPositionByTeam.get(team.id)?.get(player.position) || 0;
          const gap = (player.overall || 0) - bestAtPosition;
          if (gap < 3) return null;
          const strategy = team.strategyProfile || "balanced";
          if (strategy === "rebuild" && (player.age || 27) > 26) return null;
          return { team, gap, strategy };
        })
        .filter(Boolean)
        .sort(
          (a, b) =>
            b.gap - a.gap ||
            (b.team.overallRating || 0) - (a.team.overallRating || 0) ||
            String(a.team.id).localeCompare(String(b.team.id))
        )
        .slice(0, 3);
      for (const { team, strategy } of bidders.slice(0, 2)) {
        const bidChance = strategy === "contender" ? 0.55 : strategy === "rebuild" ? 0.3 : 0.4;
        if (!this.rng.chance(bidChance)) continue;
        const baseSalary = marketSalaryForOverall(player.overall, contractMarketOptions(this.league, player));
        const salary =
          strategy === "contender"
            ? Math.round(baseSalary * 1.08)
            : strategy === "rebuild"
              ? Math.round(baseSalary * 0.95)
              : baseSalary;
        const years =
          strategy === "rebuild" ? 4 : (player.age || 27) >= 29 ? 2 : 3;
        const offer = this.submitFreeAgencyOffer({ teamId: team.id, playerId: player.id, years, salary, initiator: "cpu" });
        if (offer.ok) submitted += 1;
      }
    }
    return { ok: true, submitted };
  }

  processFreeAgencyMarket() {
    const offers = this.league.freeAgencyMarket?.offers || [];
    if (!offers.length) return { ok: true, signed: 0 };

    let signed = 0;
    const byPlayer = new Map();
    for (const offer of offers) {
      if (!byPlayer.has(offer.playerId)) byPlayer.set(offer.playerId, []);
      byPlayer.get(offer.playerId).push(offer);
    }

    for (const [playerId, playerOffers] of byPlayer.entries()) {
      const player = this.league.players.find(
        (entry) => entry.id === playerId && entry.status === "active" && (entry.teamId === "FA" || entry.teamId === "WAIVER")
      );
      if (!player) continue;
      const ranked = playerOffers
        .slice()
        .sort((a, b) => {
          const teamA = teamById(this.league, a.teamId);
          const teamB = teamById(this.league, b.teamId);
          const rosterA = teamA ? teamPlayersAll(this.league, a.teamId) : [];
          const rosterB = teamB ? teamPlayersAll(this.league, b.teamId) : [];
          const scoreA = freeAgencyOfferScore(player, a, teamA, rosterA);
          const scoreB = freeAgencyOfferScore(player, b, teamB, rosterB);
          return scoreB - scoreA || b.salary - a.salary || b.years - a.years || a.teamId.localeCompare(b.teamId);
        });
      for (const offer of ranked) {
        const contract = buildContract({
          overall: player.overall,
          years: offer.years,
          salary: offer.salary,
          minSalary: CONTRACT_RULES.minSalary,
          ...contractMarketOptions(this.league, player),
          rng: this.rng
        });
        const reserve = this.phase === 'offseason'
          && (offer.origin === 'cpu' || offer.teamId !== this.controlledTeamId)
          ? this.getCpuRosterSpendingPlan(offer.teamId).reserved : 0;
        if (this.getTeamCapSummary(offer.teamId).capSpace < contract.capHit + reserve) continue;
        player.teamId = offer.teamId;
        player.contract = contract;
        player.rosterSlot = "active";
        recordPermanentElevationActivation(player,{teamId:offer.teamId,year:financialYearForLeague(this.league)});
        player.designations = { ir: false, pup: false, nfi: false, gameDayInactive: false };
        signed += 1;
        this.logTransaction({
          type: "fa-signing",
          teamId: offer.teamId,
          playerId,
          playerName: player.name,
          details: {
            years: offer.years, salary: offer.salary,
            offerId: offer.id || null, origin: offer.origin || "unknown",
            submittedYear: offer.submittedYear ?? null
          }
        });
        this.registerFreeAgencyMove({
          teamId: offer.teamId,
          direction: "gains",
          playerId,
          // Same scale as the loss side (S67) — the two were divided by
          // different denominators, so `losses - gains` was never a comparison
          // of like with like even before the NaN made it moot.
          value: compGainValue({ salary: offer.salary, overall: player.overall })
        });
        this.logNews(`${player.name} signed with ${offer.teamId}`, { teamId: offer.teamId, playerId });
        // Outbid receipt (S62): if the controlled team bid on this player and
        // lost, the GM learns exactly what won — visible market pressure.
        const controlledLoss = ranked.find(
          (row) => row.teamId === this.controlledTeamId && row !== offer
        );
        if (controlledLoss && offer.teamId !== this.controlledTeamId) {
          reportFreeAgencyOutbid(this.league, {
            playerName: player.name,
            playerId,
            winnerTeamId: offer.teamId,
            winningYears: offer.years,
            winningSalary: offer.salary,
            losingYears: controlledLoss.years,
            losingSalary: controlledLoss.salary,
            year: this.currentYear,
            week: this.currentWeek
          });
        }
        break;
      }
    }

    this.league.freeAgencyMarket.offers = [];
    recalculateAllTeamRatings(this.league);
    this.statBook.reindexPlayers();
    return { ok: true, signed };
  }

  // S137: the season's record beside the record its points usually produce.
  // Read from each club's own week-by-week results, the same rows the
  // standings are built from. The game archive is capped at one season of
  // games and drops the opening weeks once the playoffs are added to it.
  getSeasonLuck({ teamId = this.controlledTeamId } = {}) {
    const games = [];
    for (const team of this.league.teams || []) {
      for (const row of team.season?.weekResults || []) {
        if (!row || String(team.id) >= String(row.opponent)) continue;
        const [mine, theirs] = String(row.score || "").split("-").map(Number);
        if (!Number.isFinite(mine) || !Number.isFinite(theirs)) continue;
        games.push({ year: this.currentYear, week: row.week, seasonType: "regular", homeTeamId: team.id, awayTeamId: row.opponent, homeScore: mine, awayScore: theirs });
      }
    }
    return buildSeasonLuck({ teamId, games, year: this.currentYear });
  }

  getWhatIfReplay({ teamId = this.controlledTeamId, maxGames = 24 } = {}) {
    return buildWhatIfReplay({
      teamId,
      games: this.getRecentBoxScores(teamId, maxGames),
      getBoxScore: (gameId) => this.getBoxScore(gameId),
      seasonKey: `${this.currentYear}:${teamId}`
    });
  }

  getTables({ table, category, filters = {} }) {
    if (table === "playerSeason") return this.statBook.getPlayerSeasonTable(category, filters);
    if (table === "playerCareer") return this.statBook.getPlayerCareerTable(category, filters);
    if (table === "teamSeason") return this.statBook.getTeamSeasonTable(filters);
    return [];
  }

  getPlayerTimeline(playerId, { seasonType = "regular" } = {}) {
    const player = [...this.league.players, ...this.league.retiredPlayers].find((entry) => entry.id === playerId);
    if (!player) return null;
    const normalizedSeasonType = normalizeSeasonType(seasonType, "regular");
    const timeline = Object.entries(player.seasonStats || {})
      .map(([year, stats]) => {
        const numericYear = Number(year);
        const teamId = stats.meta?.teamId || player.teamId;
        return {
          year: numericYear,
          teamId,
          teamName: teamById(this.league, teamId)?.name || teamId,
          pos: stats.meta?.position || player.position,
          champion: this.league.champions.some((entry) => entry.year === numericYear && entry.championTeamId === teamId),
          awards: this.getPlayerAwards(playerId, numericYear).map((entry) => entry.award),
          stats: normalizedSeasonType === "all" ? stats : stats.splits?.[normalizedSeasonType] || createZeroedSeasonStats()
        };
      })
      .filter((entry) => {
        const total =
          (entry.stats?.games || 0) +
          (entry.stats?.passing?.att || 0) +
          (entry.stats?.rushing?.att || 0) +
          (entry.stats?.receiving?.targets || 0) +
          (entry.stats?.defense?.tackles || 0) +
          (entry.stats?.kicking?.fga || 0) +
          (entry.stats?.punting?.punts || 0);
        return normalizedSeasonType === "all" ? true : total > 0;
      })
      .sort((a, b) => a.year - b.year);
    return {
      playerId: player.id,
      player: player.name,
      pos: player.position,
      status: player.status,
      seasonType: normalizedSeasonType,
      timeline
    };
  }

  getTeamHistory(teamId) {
    const team = teamById(this.league, teamId);
    return {
      teamId,
      teamName: team?.name || teamId,
      identity: team ? toTeamIdentity(team) : null,
      seasons: this.statBook.getTeamSeasonTable({ team: teamId }).sort((a, b) => a.year - b.year),
      championships: this.league.champions.filter((entry) => entry.championTeamId === teamId),
      retiredNumbers: (team?.retiredNumbers || []).slice().sort((a, b) => (a.number || 0) - (b.number || 0))
    };
  }

  getPlayerAwardCounts(playerId) {
    return this.getPlayerAwards(playerId).reduce((counts, entry) => {
      counts[entry.award] = (counts[entry.award] || 0) + 1;
      return counts;
    }, {});
  }

  getPlayerCareerApproximateValue(playerId) {
    const player = [...this.league.players, ...this.league.retiredPlayers].find((entry) => entry.id === playerId);
    if (!player) return 0;
    const category = primaryCategoryForPosition(player.position);
    const row = this.statBook.getPlayerCareerTable(category, { seasonType: "all" }).find((entry) => entry.playerId === playerId);
    return row?.av || 0;
  }

  getPlayerChampionships(playerId) {
    const player = this.league.players.find((entry) => entry.id === playerId)
      || this.league.retiredPlayers.find((entry) => entry.id === playerId);
    return player ? countPlayerChampionships(player, this.league.champions) : 0;
  }

  getEligibleRetiredNumberTeams(playerId) {
    const player = [...this.league.players, ...this.league.retiredPlayers].find((entry) => entry.id === playerId);
    if (!player) return [];
    const teamIds = new Set();
    if (player.teamId && !["FA", "WAIVER", "RET"].includes(player.teamId)) teamIds.add(player.teamId);
    for (const season of Object.values(player.seasonStats || {})) {
      if (season.meta?.teamId) teamIds.add(season.meta.teamId);
      for (const teamId of Object.keys(season.meta?.teamGames || {})) teamIds.add(teamId);
    }
    return [...teamIds]
      .filter((teamId) => teamById(this.league, teamId))
      .sort()
      .map((teamId) => ({
        teamId,
        teamName: teamById(this.league, teamId)?.name || teamId,
        alreadyRetired: (teamById(this.league, teamId)?.retiredNumbers || []).some((entry) => entry.playerId === playerId)
      }));
  }

  /**
   * Rebuild the Hall of Fame from the retirement record.
   *
   * S71: this used to accumulate — anyone who ever cleared the threshold stayed
   * in forever, and the threshold (240) sat barely above the score an entirely
   * ordinary long career produced, because `hallOfFameLegacyScore` opens with
   * `overall * 1.6`. Measured over ten simulated seasons, **24.5% of everyone
   * who ever retired was a Hall of Famer** and the gallery was effectively a
   * list of whichever position group the (then broken) value scale favoured.
   *
   * Scarcity is now structural rather than threshold-dependent. The Hall is
   * rebuilt deterministically each refresh: candidates are scored, ranked, and
   * admitted year by year under a class-size cap, so a candidate who misses his
   * first ballot stays eligible and a backlog forms the way a real Hall's does.
   * Rebuilding rather than accumulating also means a corrected value scale
   * repairs the Hall of an existing save instead of leaving its mistakes frozen.
   *
   * Both bounds stay league settings, so a player who wants a crowded Hall can
   * have one.
   */
  getHallOfFameCandidates() {
    const settings = this.getLeagueSettings();
    const yearsRetiredMin = Number(settings.hallOfFameYearsRetiredMin ?? 0);
    const eligible = this.league.retiredPlayers.filter((player) =>
      this.currentYear - Number(player.retiredYear || this.currentYear) >= yearsRetiredMin);
    if (!eligible.length) return [];
    const values = this.statBook.getPrimaryCareerValues(eligible, (player) => primaryCategoryForPosition(player.position));
    const awardCounts = new Map(eligible.map((player) => [player.id, {}]));
    for (const season of this.league.awards || []) {
      for (const [playerId, award] of awardRecipients(season)) {
        const counts = awardCounts.get(playerId);
        if (counts) counts[award] = (counts[award] || 0) + 1;
      }
    }
    return eligible.map((player) => this.scoreHallOfFameCandidate(player, {
      careerAv: values.get(player.id) || 0,
      awardCounts: awardCounts.get(player.id)
    }));
  }

  refreshHallOfFame({ candidates = null } = {}) {
    const settings = this.getLeagueSettings();
    const inductionScoreMin = Number(settings.hallOfFameInductionScoreMin ?? 450);
    const yearsRetiredMin = Number(settings.hallOfFameYearsRetiredMin ?? 0);
    const maxClassSize = Math.max(1, Number(settings.hallOfFameMaxClassSize ?? 6));
    const eligibleCandidates = (candidates || this.getHallOfFameCandidates())
      .filter((row) => row.inductionScore >= inductionScoreMin);

    // Best resume first; player id breaks ties so a replay is byte-identical.
    eligibleCandidates.sort(
      (a, b) =>
        b.inductionScore - a.inductionScore || String(a.player.id).localeCompare(String(b.player.id))
    );

    // Walk the ballots in order. Each year admits at most one class from the
    // players who were already eligible that year.
    const firstBallot = eligibleCandidates.reduce(
      (earliest, row) => Math.min(earliest, row.retiredYear + yearsRetiredMin),
      this.currentYear
    );
    const admitted = [];
    const pending = new Set(eligibleCandidates);
    for (let ballotYear = firstBallot; ballotYear <= this.currentYear; ballotYear += 1) {
      let seats = maxClassSize;
      for (const row of eligibleCandidates) {
        if (seats <= 0) break;
        if (!pending.has(row)) continue;
        if (row.retiredYear + yearsRetiredMin > ballotYear) continue;
        pending.delete(row);
        admitted.push({ ...row, classYear: ballotYear });
        seats -= 1;
      }
    }

    this.league.hallOfFame = admitted
      .map(({ player, retiredYear, awardCounts, legacyScore, careerAv, championships, inductionScore, classYear }) => {
        const teams = [...new Set(Object.entries(player.seasonStats || {})
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, season]) => season.meta?.teamId || player.teamId)
          .filter(Boolean))];
        return {
          playerId: player.id,
          player: player.name,
          pos: player.position,
          retiredYear,
          classYear,
          inductionScore: Number(inductionScore.toFixed(1)),
          legacyScore,
          careerAv,
          championships,
          awardCounts,
          teams,
          retiredNumbers: teams.flatMap((teamId) =>
            (teamById(this.league, teamId)?.retiredNumbers || [])
              .filter((entry) => entry.playerId === player.id)
              .map((entry) => ({ teamId, number: entry.number }))
          )
        };
      })
      .sort((a, b) => (b.careerAv || 0) - (a.careerAv || 0) || (b.legacyScore || 0) - (a.legacyScore || 0));
    return this.league.hallOfFame;
  }

  scoreHallOfFameCandidate(player, { careerAv = null, awardCounts = null } = {}) {
    awardCounts ??= this.getPlayerAwardCounts(player.id);
    const legacyScore = hallOfFameLegacyScore(player);
    careerAv ??= this.getPlayerCareerApproximateValue(player.id);
    const championships = countPlayerChampionships(player, this.league.champions);
    const inductionScore =
      legacyScore +
      careerAv * 1.4 +
      (awardCounts.MVP || 0) * 24 +
      (awardCounts.OPOY || 0) * 14 +
      (awardCounts.DPOY || 0) * 14 +
      (awardCounts.AllPro1 || 0) * 10 +
      championships * 8;
    return {
      player,
      retiredYear: Number(player.retiredYear || this.currentYear),
      awardCounts,
      legacyScore,
      careerAv,
      championships,
      inductionScore
    };
  }

  getHallOfFameBallot({ limit = 12, refresh = true, candidates = null } = {}) {
    const scoredCandidates = candidates || this.getHallOfFameCandidates();
    if (refresh) this.refreshHallOfFame({ candidates: scoredCandidates });
    const settings = this.getLeagueSettings();
    const inductionScoreMin = Number(settings.hallOfFameInductionScoreMin ?? 450);
    const inducted = new Set((this.league.hallOfFame || []).map((entry) => entry.playerId));
    return scoredCandidates
      .filter((row) => !inducted.has(row.player.id))
      .sort((a, b) => b.inductionScore - a.inductionScore || String(a.player.id).localeCompare(String(b.player.id)))
      .slice(0, normalizeCount(limit, 1, 50, 12))
      .map((row, index) => ({
        rank: index + 1,
        playerId: row.player.id,
        player: row.player.name,
        pos: row.player.position,
        retiredYear: row.retiredYear,
        inductionScore: Number(row.inductionScore.toFixed(1)),
        gapToInduction: Number(Math.max(0, inductionScoreMin - row.inductionScore).toFixed(1)),
        ballotStatus: row.inductionScore >= inductionScoreMin ? "eligible-backlog" : "watch",
        careerAv: row.careerAv,
        championships: row.championships,
        awardCounts: row.awardCounts
      }));
  }

  getHallOfFameHistory({ refresh = true, candidates = null } = {}) {
    if (refresh) this.refreshHallOfFame({ candidates: candidates || this.getHallOfFameCandidates() });
    return this.league.hallOfFame.map((entry) => {
      const player = this.league.retiredPlayers.find((row) => row.id === entry.playerId)
        || this.league.players.find((row) => row.id === entry.playerId)
        || null;
      return {
        ...entry,
        jerseyNumber: player?.jerseyNumber ?? null,
        careerStats: player?.careerStats || createZeroedSeasonStats()
      };
    });
  }

  retireJerseyNumber({ teamId, playerId }) {
    const settings = this.getLeagueSettings();
    const team = teamById(this.league, teamId);
    const player = [...this.league.players, ...this.league.retiredPlayers].find((entry) => entry.id === playerId);
    if (!team) return { ok: false, error: "Team not found." };
    if (!player) return { ok: false, error: "Player not found." };
    const isRetired = player.status === "retired" || player.teamId === "RET"
      || this.league.retiredPlayers.some((entry) => entry.id === playerId);
    if (settings.retiredNumberRequireRetiredPlayer !== false && !isRetired) {
      return {
        ok: false,
        error: "Only retired players can have jerseys retired.",
        reasonCode: "history-retired-number-active"
      };
    }
    if (!Number.isFinite(player.jerseyNumber)) return { ok: false, error: "Player has no jersey number on record." };
    const eligibleTeams = new Set(this.getEligibleRetiredNumberTeams(playerId).map((entry) => entry.teamId));
    if (!eligibleTeams.has(teamId)) {
      return { ok: false, error: "That player has no recorded playing history with this team." };
    }
    const careerAv = this.getPlayerCareerApproximateValue(playerId);
    if (careerAv < Number(settings.retiredNumberCareerAvMin || 0)) {
      return {
        ok: false,
        error: `That player does not meet the retired-number AV floor of ${settings.retiredNumberCareerAvMin}.`,
        reasonCode: "history-retired-number-av"
      };
    }
    if (settings.retiredNumberRequireHallOfFame === true) {
      this.refreshHallOfFame();
      if (!(this.league.hallOfFame || []).some((entry) => entry.playerId === playerId)) {
        return {
          ok: false,
          error: "This league requires Hall of Fame induction before retiring a jersey number.",
          reasonCode: "history-retired-number-hof"
        };
      }
    }
    if ((team.retiredNumbers || []).some((entry) => entry.playerId === playerId)) {
      return { ok: false, error: "That player's jersey is already retired for this team." };
    }
    if ((team.retiredNumbers || []).some((entry) => Number(entry.number) === Number(player.jerseyNumber))) {
      return { ok: false, error: `Number ${player.jerseyNumber} is already retired by this team.` };
    }
    const awardCounts = this.getPlayerAwardCounts(playerId);
    const record = {
      number: player.jerseyNumber,
      playerId,
      player: player.name,
      pos: player.position,
      retiredYear: this.currentYear,
      careerAv,
      championships: this.getPlayerChampionships(playerId),
      awards: awardCounts
    };
    team.retiredNumbers.push(record);
    team.retiredNumbers.sort((a, b) => (a.number || 0) - (b.number || 0));
    reportMilestone(this.league, {
      type: "jersey-retirement",
      year: this.currentYear,
      teamIds: [teamId],
      playerIds: [playerId],
      headline: `🎽 ${teamLabel(this.league, teamId)} retire #${player.jerseyNumber} for ${player.name}`,
      detail: `No one wears #${player.jerseyNumber} in ${teamId} colors again. Career AV ${careerAv}, ${record.championships} title${record.championships === 1 ? "" : "s"}.`
    });
    this.logTransaction({
      type: "retired-number",
      teamId,
      playerId,
      playerName: player.name,
      details: { number: player.jerseyNumber }
    });
    this.logNews(`${teamId} retired #${player.jerseyNumber} for ${player.name}`, { teamId, playerId });
    this.refreshHallOfFame();
    return { ok: true, teamId, retiredNumbers: team.retiredNumbers };
  }

  getPlayerAwards(playerId, year = null) {
    const matches = [];
    for (const season of this.league.awards || []) {
      if (year != null && season.year !== year) continue;
      for (const [recipient, award] of awardRecipients(season)) {
        if (recipient === playerId) matches.push({ year: season.year, award });
      }
    }
    return matches;
  }

  runRealismVerification({ seasons = 12, seedOffset = null, checkpoint = null, onCheckpoint = null, maxSeasons = null } = {}) {
    const simYears = normalizeCount(seasons, 1, 30, 12);
    const progressionStart = summarizeLeagueProgression(this.league);
    const scanRaw = session => scanFiniteSimulationState({ league: session.league, statBook: session.statBook }, { maxPasses: 8 });
    const sourceIntegrity = scanRaw(this);
    const snapshot = JSON.parse(JSON.stringify(this.toSnapshot()));
    const historyIndex = Array.isArray(this.realismVerificationHistory) ? this.realismVerificationHistory.length : 0;
    const resolvedSeedOffset = seedOffset == null ? 9_973 + historyIndex * 7_919 : Number(seedOffset || 0);
    const shiftedSeed = Number(snapshot.rngSeed || Date.now()) + resolvedSeedOffset;
    // A continuation is the SAME career and baseline, not a new shorter sample.
    // The CLI additionally binds its checkpoint to the complete source/configuration.
    const sourceSignature = JSON.stringify({ progressionStart, sourceIntegrity, seed: snapshot.rngSeed,
      streams: snapshot.rngStreams, year: snapshot.currentYear, seasonsSimulated: snapshot.seasonsSimulated,
      settings: this.getLeagueSettings(), seasonProfile: this.realismProfile, careerProfile: this.careerRealismProfile });
    const legacySignature = JSON.parse(sourceSignature);
    delete legacySignature.sourceIntegrity.passes;
    const matchesSource = !checkpoint || checkpoint.sourceSignature === sourceSignature
      || (checkpoint.schemaVersion === "1.0" && checkpoint.sourceSignature === JSON.stringify(legacySignature));
    if (maxSeasons != null && (!Number.isInteger(maxSeasons) || maxSeasons < 1 || maxSeasons > 30)) {
      throw new Error("Realism segment size must be an integer from 1 to 30.");
    }
    if (checkpoint && (!["1.0", "2.0"].includes(checkpoint.schemaVersion) || checkpoint.kind !== "continuous-realism-checkpoint"
      || checkpoint.seasons !== simYears || checkpoint.seedOffset !== resolvedSeedOffset || checkpoint.shiftedSeed !== shiftedSeed
      || !matchesSource || !Number.isInteger(checkpoint.completedSeasons)
      || checkpoint.completedSeasons < 0 || checkpoint.completedSeasons > simYears || !checkpoint.snapshot
      || checkpoint.snapshot.seasonsSimulated !== Number(snapshot.seasonsSimulated || 0) + checkpoint.completedSeasons)) {
      throw new Error("Realism checkpoint does not match this source, seed, profiles or season window.");
    }
    snapshot.rngSeed = shiftedSeed;
    if (snapshot.rngStreams?.baseSeed != null) snapshot.rngStreams.baseSeed = shiftedSeed;

    const rawScans = restoreNumericCoverage(checkpoint, sourceIntegrity.scannedRoots);
    const clone = GameSession.fromSnapshot(checkpoint ? checkpoint.snapshot : snapshot, (seed) => new this.rng.constructor(seed));
    let completedSeasons = checkpoint?.completedSeasons || 0;
    const stopAfter = Math.min(simYears, completedSeasons + (maxSeasons ?? simYears));
    for (; completedSeasons < stopAfter;) {
      clone.simulateOneSeason({ runOffseasonAfter: true });
      completedSeasons += 1;
      // This must precede toSnapshot/JSON: warehouse is omitted there and JSON
      // would erase NaN/Infinity. Keep failures even if later seasons recover.
      rawScans.push(scanRaw(clone));
      if (typeof onCheckpoint === "function") onCheckpoint({
        schemaVersion: "2.0", kind: "continuous-realism-checkpoint", seasons: simYears,
        completedSeasons, seedOffset: resolvedSeedOffset, shiftedSeed, sourceSignature,
        rawNumericCoverage: numericCoverageCheckpoint(rawScans),
        snapshot: JSON.parse(JSON.stringify(clone.toSnapshot()))
      });
    }
    if (completedSeasons < simYears) return {
      kind: "realism-verification-progress", status: "incomplete", authoritative: false,
      completedSeasons, totalSeasons: simYears
    };
    const progressionEnd = summarizeLeagueProgression(clone.league);
    const progression = buildProgressionParityReceipt({
      start: progressionStart,
      end: progressionEnd,
      seasons: simYears,
      seed: shiftedSeed,
      developmentProfile: PLAYER_DEVELOPMENT_PROFILE
    });
    const simulatedIntegrity = summarizeNumericCoverage(rawScans, sourceIntegrity.scannedRoots);
    const numericIntegrity = {
      status: sourceIntegrity.status === "pass" && simulatedIntegrity.status === "pass" ? "pass" : "fail",
      source: sourceIntegrity,
      simulated: simulatedIntegrity
    };

    const simulatedYears = [...new Set(clone.statBook.teamSeasonArchive.map((row) => row.year))]
      .sort((a, b) => a - b)
      .slice(-simYears);

    const seasonSnapshots = simulatedYears.map((year) =>
      buildPositionCalibrationSnapshot({
        league: clone.league,
        year,
        profile: clone.realismProfile
      })
    );

    const seasonByPosition = {};
    for (const [position, details] of Object.entries(clone.realismProfile.positions || {})) {
      const metrics = {};
      for (const [metricPath, target] of Object.entries(details.metrics || {})) {
        let weighted = 0;
        let sampleWeight = 0;
        for (const snap of seasonSnapshots) {
          const sampleSize = snap?.[position]?.sampleSize || 0;
          const actual = snap?.[position]?.averages?.[metricPath] || 0;
          weighted += actual * Math.max(1, sampleSize);
          sampleWeight += Math.max(1, sampleSize);
        }
        const actualAverage = sampleWeight ? weighted / sampleWeight : 0;
        const drift = percentDrift(actualAverage, Number(target) || 0);
        metrics[metricPath] = {
          target: Number((Number(target) || 0).toFixed(2)),
          actual: Number(actualAverage.toFixed(2)),
          driftPct: Number((drift * 100).toFixed(2)),
          status: driftStatus(Math.abs(drift))
        };
      }
      seasonByPosition[position] = {
        yearsObserved: simulatedYears.length,
        metrics
      };
    }

    const careerSnapshot = buildCareerCalibrationSnapshot({
      league: clone.league,
      profile: clone.careerRealismProfile,
      includeActive: true
    });

    const careerByPosition = {};
    for (const [position, details] of Object.entries(clone.careerRealismProfile.positions || {})) {
      const metrics = {};
      for (const [metricPath, target] of Object.entries(details.metrics || {})) {
        const actual = careerSnapshot?.[position]?.averages?.[metricPath] || 0;
        const drift = percentDrift(actual, Number(target) || 0);
        metrics[metricPath] = {
          target: Number((Number(target) || 0).toFixed(2)),
          actual: Number(actual.toFixed(2)),
          driftPct: Number((drift * 100).toFixed(2)),
          status: driftStatus(Math.abs(drift), { warn: 0.18, fail: 0.35 })
        };
      }
      careerByPosition[position] = {
        sampleSize: careerSnapshot?.[position]?.sampleSize || 0,
        minCareerSeasons: details.minCareerSeasons || 1,
        minCareerGames: details.minCareerGames || 0,
        qualifiers: details.qualifiers || {},
        metrics
      };
    }

    const flattenStatuses = (block) =>
      Object.values(block).flatMap((entry) => Object.values(entry.metrics || {}).map((metric) => metric.status));
    const seasonStatuses = flattenStatuses(seasonByPosition);
    const careerStatuses = flattenStatuses(careerByPosition);
    const statusSummary = {
      season: {
        onTarget: seasonStatuses.filter((s) => s === "on-target").length,
        watch: seasonStatuses.filter((s) => s === "watch").length,
        outOfRange: seasonStatuses.filter((s) => s === "out-of-range").length
      },
      career: {
        onTarget: careerStatuses.filter((s) => s === "on-target").length,
        watch: careerStatuses.filter((s) => s === "watch").length,
        outOfRange: careerStatuses.filter((s) => s === "out-of-range").length
      }
    };

    const progressionHistory = appendProgressionHistory(
      this.realismVerificationHistory,
      progression
    );
    const report = {
      generatedAt: Date.now(),
      simulatedYears,
      sourceProfiles: {
        season: clone.realismProfile?.meta || null,
        career: clone.careerRealismProfile?.meta || null
      },
      seasonByPosition,
      careerByPosition,
      progression,
      progressionHistory,
      numericIntegrity,
      retirementPolicy: {
        maxAgeByPosition: POSITION_MAX_AGE_LIMITS,
        winningRetentionEnabled: this.getLeagueSettings().retirementWinningRetention !== false,
        overrideMinWinningPct: this.getLeagueSettings().retirementOverrideMinWinningPct ?? 0.55
      },
      statusSummary: {
        ...statusSummary,
        progression: progression.status,
        numericIntegrity: numericIntegrity.status
      }
    };
    this.realismVerificationHistory = progressionHistory;
    this.lastRealismVerificationReport = report;
    return report;
  }

  getQaReport(year = this.currentYear) {
    const target = {
      pointsPerGame: 22.4,
      passingYardsPerAttempt: 7.1,
      sackRate: 0.064,
      interceptionRate: 0.024,
      rushYardsPerAttempt: 4.3
    };
    const teams = this.statBook.getTeamSeasonTable({ year });
    const ppg = teams.length ? teams.reduce((sum, row) => sum + row.pf / 17, 0) / teams.length : 0;

    const passing = this.statBook.getPlayerSeasonTable("passing", { year });
    const attempts = passing.reduce((sum, row) => sum + (row.att || 0), 0);
    const passYds = passing.reduce((sum, row) => sum + (row.yds || 0), 0);
    const sacks = passing.reduce((sum, row) => sum + (row.sacks || 0), 0);
    const ints = passing.reduce((sum, row) => sum + (row.int || 0), 0);

    const rushing = this.statBook.getPlayerSeasonTable("rushing", { year });
    const rushAtt = rushing.reduce((sum, row) => sum + (row.att || 0), 0);
    const rushYds = rushing.reduce((sum, row) => sum + (row.yds || 0), 0);

    const actual = {
      pointsPerGame: Number(ppg.toFixed(2)),
      passingYardsPerAttempt: Number((attempts ? passYds / attempts : 0).toFixed(3)),
      sackRate: Number((attempts ? sacks / (attempts + sacks) : 0).toFixed(4)),
      interceptionRate: Number((attempts ? ints / attempts : 0).toFixed(4)),
      rushYardsPerAttempt: Number((rushAtt ? rushYds / rushAtt : 0).toFixed(3))
    };

    return {
      year,
      target,
      actual,
      deltas: {
        pointsPerGame: Number((actual.pointsPerGame - target.pointsPerGame).toFixed(2)),
        passingYardsPerAttempt: Number((actual.passingYardsPerAttempt - target.passingYardsPerAttempt).toFixed(3)),
        sackRate: Number((actual.sackRate - target.sackRate).toFixed(4)),
        interceptionRate: Number((actual.interceptionRate - target.interceptionRate).toFixed(4)),
        rushYardsPerAttempt: Number((actual.rushYardsPerAttempt - target.rushYardsPerAttempt).toFixed(3))
      },
      calibration: this.lastCalibrationReport
    };
  }

  exportState() {
    const playerSeasonTables = Object.fromEntries(
      TABLE_CATEGORIES.map((category) => [category, this.statBook.getPlayerSeasonTable(category)])
    );
    const playerCareerTables = Object.fromEntries(
      TABLE_CATEGORIES.map((category) => [category, this.statBook.getPlayerCareerTable(category)])
    );

    return {
      meta: {
        game: GAME_NAME,
        yearsSimulated: this.seasonsSimulated,
        startYear: this.startYear,
        endYear: this.currentYear - (this.phase === "regular-season" ? 1 : 0),
        activePlayers: this.league.players.length,
        retiredPlayers: this.league.retiredPlayers.length
      },
      league: this.league,
      champions: this.league.champions,
      awards: this.league.awards,
      teamSeasonTable: this.statBook.getTeamSeasonTable(),
      playerSeasonTables,
      playerCareerTables,
      records: this.statBook.getRecords(),
      lastCalibrationReport: this.lastCalibrationReport,
      lastRealismVerificationReport: this.lastRealismVerificationReport
    };
  }
}
