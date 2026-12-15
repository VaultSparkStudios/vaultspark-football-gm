// S133 Frame Matters: the body as a scout reads it on the player dossier, plus
// the offseason body programme for the club's own players. Loaded with the
// portrait renderer (appCore.ensurePortraitRenderer), never at boot. The
// numbers come from the engine (src/domain/physicalProfile.js), measured
// against the league today, and the same model moves the games.
import { escapeHtml, showToast, teamName } from "./appCore.js";
import { playerAwardLabel } from "./awardLabels.js";
import { state, TEAM_THEME_MAP } from "./appState.js";
import { buildPlayerMovementControls as movementControls, buildPlayerPhysiqueSvg as physiqueRenderer } from "./playerPortrait.js";

const FRAME_HINTS = Object.freeze({
  long: "Long arms for his position: wins at the line and at the catch point.",
  power: "Heavy and compact: anchors, drives and breaks arm tackles.",
  tower: "Tall for his position: a big target and a long reach.",
  compact: "Short and solid: low leverage, hard to move off a spot.",
  lean: "Light for his position: quick, but every collision costs more.",
  thick: "Heavy for his position: holds the point, slower over distance.",
  prototype: "Built like the average starter at his position."
});

const PROGRAMS = Object.freeze([
  ["maintain", "Maintain", "Keep his current frame."],
  ["bulk", "Bulk up", "About +8 lb: more strength, a step slower."],
  ["lean", "Lean down", "About -8 lb: quicker off the mark, less power at contact."]
]);

// The players whose strip is on screen, so the card button can draw the one
// it belongs to without another request.
const shownPlayers = new Map();
let cardClicksInstalled = false;

function installPlayerCardClicks(doc = globalThis.document) {
  if (cardClicksInstalled || !doc?.addEventListener) return;
  cardClicksInstalled = true;
  doc.addEventListener("click", async (event) => {
    const button = event.target?.closest?.("[data-player-card]");
    if (!button) return;
    const player = shownPlayers.get(button.dataset.playerCard);
    if (!player) return;
    button.disabled = true;
    try {
      const { downloadPlayerCard } = await import("./playerShareCard.js");
      const teamColors = TEAM_THEME_MAP[String(player.teamId || "").toUpperCase()] || null;
      const cardPlayer = { ...player, clubName: teamName(player.teamId) };
      await downloadPlayerCard(cardPlayer, { silhouetteSvg: physiqueRenderer(player, { teamColors, idSuffix: "-share-card" }), teamColors });
      showToast(`Player card saved: ${player.name || "player"}`);
    } catch {
      showToast("Could not build the player card.");
    } finally { button.disabled = false; }
  });
}

export function renderFrameStrip(player, { controlledTeamId = state.dashboard?.controlledTeamId } = {}) {
  const card = player?.physicalCard;
  if (!card) return "";
  if (player.id != null) {
    shownPlayers.set(String(player.id), player);
    if (shownPlayers.size > 40) shownPlayers.delete(shownPlayers.keys().next().value);
    installPlayerCardClicks();
  }
  const ras = card.ras == null ? NaN : Number(card.ras);
  const rasTier = ras >= 8 ? "elite" : ras >= 6 ? "good" : ras >= 4 ? "average" : "poor";
  const hint = FRAME_HINTS[card.archetypeKey] || "";
  const cells = [
    `<div class="frame-cell frame-archetype" title="${escapeHtml(hint)}"><span>Frame</span><strong>${escapeHtml(card.archetype)}</strong></div>`,
    Number.isFinite(ras) ? `<div class="frame-cell frame-ras frame-ras-${rasTier}" title="Relative Athletic Score: size and workouts against his position, 0 to 10"><span>RAS</span><strong>${ras.toFixed(1)}</strong><i style="--ras:${Math.max(0, Math.min(10, ras)) * 10}%"></i></div>` : "",
    card.speedScore != null ? `<div class="frame-cell" title="Speed Score: weight × 200 ÷ forty⁴. About 100 is average for a back."><span>Speed Score</span><strong>${escapeHtml(card.speedScore)}</strong></div>` : "",
    card.catchRadiusInches != null && ["WR", "TE", "RB", "DB"].includes(player.position) ? `<div class="frame-cell" title="Highest point he can catch a ball: standing reach plus vertical jump"><span>Catch radius</span><strong>${escapeHtml(card.catchRadiusInches)}″</strong></div>` : ""
  ].filter(Boolean);
  const ownPlayer = player.teamId && player.teamId === controlledTeamId && !player.isDraftProspect && !["K", "P"].includes(player.position);
  const current = player.bodyProgram || "maintain";
  const programControl = ownPlayer
    ? `<div class="body-program" role="group" aria-label="Offseason body program for ${escapeHtml(player.name || "this player")}"><span class="small">Offseason body program</span>${PROGRAMS.map(([id, label, tip]) => `<button type="button" class="body-program-btn${current === id ? " active" : ""}" aria-pressed="${current === id}" data-player-id="${escapeHtml(player.id)}" data-program="${id}" title="${escapeHtml(tip)}">${label}</button>`).join("")}</div>`
    : "";
  const shareControl = player.id != null ? `<button type="button" class="player-card-btn" data-player-card="${escapeHtml(player.id)}" title="Download a scouting card image: game-kit silhouette, frame, RAS and measurables">Download player card</button>` : "";
  return `<div class="player-frame-strip" aria-label="Frame and athletic profile">${cells.join("")}<p class="small muted">${escapeHtml(hint)}</p>${programControl}${shareControl}</div>`;
}

/** Set a body programme from a dossier button; the caller supplies api and UI hooks. */
export async function applyBodyProgramChoice(button, { api, applyDashboard, showToast }) {
  const payload = await api("/api/players/body-program", {
    method: "POST",
    body: { teamId: state.dashboard?.controlledTeamId, playerId: button.dataset.playerId, program: button.dataset.program }
  });
  applyDashboard(payload.state);
  const selected = payload.program || button.dataset.program;
  const summary = button.closest("#playerProfileSummary");
  for (const sibling of summary?.querySelectorAll(".body-program-btn") || []) {
    const pressed = sibling.dataset.program === selected;
    sibling.classList.toggle("active", pressed);
    sibling.setAttribute("aria-pressed", String(pressed));
  }
  showToast(`${payload.receipt?.label}: ${payload.receipt?.playerName} (applies this offseason)`);
}

// The dossier's physique section (moved out of the boot graph in S133).
export function renderPlayerPhysique(player) {
  const record = player.bodyMeasurements || { values: {}, provenance: {} };
  const rows = [["Height", "heightInches"], ["Weight", "weightLbs"], ["Arm length", "armLengthInches"], ["Wingspan", "wingspanInches"], ["Hand span", "handSizeInches"]];
  if (record.values.handLengthInches != null) rows.push(["Hand length", "handLengthInches"]);
  for (const [label, key] of [["Hip joint spacing", "hipJointSpanInches"], ["Foot length", "footLengthInches"], ["Foot width", "footWidthInches"]]) {
    if (record.values[key] != null) rows.push([label, key]);
  }
  return `<details class="player-physique"><summary>Physique &amp; measurables</summary>
    <div class="player-body-comparisons">
    <div class="player-physique-front"><strong class="player-body-view-label">Front silhouette</strong>${physiqueRenderer(player, { teamColors: TEAM_THEME_MAP[String(player?.teamId || "").toUpperCase()] || null })}</div>
    <details class="player-physique-side"><summary>Side silhouette</summary>${physiqueRenderer(player, { view: "side", idSuffix: "-dossier-side" })}</details>
    ${movementControls(player)}
    </div>
    <dl>${rows.map(([label, key]) => {
      const value = record.values[key];
      const source = record.provenance[key] || {};
      const display = value == null ? "Not recorded" : `${value}${key === "weightLbs" ? " lb" : "″"}${source.kind === "fictional-estimate" ? " · estimated" : ""}`;
      const reconciliation = player.visualFrame?.measurementReconciliation?.find(row => row.measurement === key);
      const note = reconciliation?.status === 'incompatible-endpoint' ? ' · different measurement method; visual estimate used'
        : reconciliation?.status === 'outside-rendering-bounds' ? ' · outside supported visual range; estimate used'
          : reconciliation?.status === 'companion-dimension-missing' ? ' · companion foot dimension missing; visual estimate used' : '';
      return `<div><dt>${label}</dt><dd>${escapeHtml(display + note)}</dd></div>`;
    }).join("")}</dl>
    <p class="small">Front view in the club's game kit; side view in a training kit without pads. Front and side share a height scale. Body shape and missing limb measurements are visual estimates.</p>
  </details>`;
}

export function renderPlayerEvaluation(evaluation = {}) {
  const heading = evaluation.year == null ? evaluation.seasonLabel : `${evaluation.year} ${evaluation.seasonLabel?.toLowerCase()}`;
  const cells = rows => `<dl class="player-evaluation-grid">${rows.map(({label, value, sample, sampleLabel, unit, derived}) => {
    const score = unit === "made" ? `${value} of ${sample}` : `${value}${unit || ""}`;
    const context = derived ? "Derived from base grade" : sample && unit !== "made" ? `Across ${sample} ${sampleLabel}` : "";
    return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(score)}</dd>${context ? `<dd class="small">${escapeHtml(context)}</dd>` : ""}</div>`;
  }).join("")}</dl>`;
  return `<div class="player-evaluation" id="playerEvaluation" tabindex="-1">
    <section><h3>Key ratings</h3>${evaluation.ratings?.length ? `<dl class="player-rating-chart">${evaluation.ratings.map(({ label, value, derived }) => `<div><dt>${escapeHtml(label)}${derived ? ' <span class="small muted">estimated</span>' : ''}</dt><dd><meter min="0" max="99" value="${escapeHtml(value)}" aria-label="${escapeHtml(label)}"></meter><strong>${escapeHtml(value)}</strong></dd></div>`).join("")}</dl>` : `<p class="small">${evaluation.scoutOnly ? "Individual ratings are hidden until this player joins the league." : "No position ratings recorded."}</p>`}</section>
    <section><h3>${escapeHtml(heading || "Season production")}</h3>${evaluation.production?.length ? `
      ${evaluation.games == null ? "" : `<p class="small">${escapeHtml(`${evaluation.games} ${evaluation.games === 1 ? "game" : "games"}${evaluation.historical ? " · most recent recorded season" : ""}`)}</p>`}${cells(evaluation.production)}` :
      '<p class="small">No production recorded for this view.</p>'}</section>
  </div>`;
}

export function renderPlayerLife(life, player) {
  const { path, career, updates = [], canTrain, trainingQueued } = life || {};
  const chapters = career?.chapters || [];
  const id = escapeHtml(player.id);
  const button = (program, label, pressed) => `<button type="button" class="body-program-btn${pressed ? " active" : ""}" data-player-id="${id}" data-program="${program}" aria-pressed="${pressed}">${escapeHtml(label)}</button>`;
  const training = canTrain || trainingQueued ? `<section class="player-life-training"><h4>Offseason skill training</h4>
    <p class="small">Build on his college work in ${escapeHtml(path.ratingLabel.toLowerCase())}. He earns one point before annual development if he is on this club at progression and has room to improve. This uses the same offseason slot as a body program.</p><div class="row compact">
    ${canTrain ? button("craft", `Train ${path.ratingLabel.toLowerCase()}`, trainingQueued) : ""}${button("maintain", "Clear program", !trainingQueued && player.bodyProgram === "maintain")}</div></section>` : "";
  const yearText = career?.debutYear === career?.lastYear ? career?.debutYear : `${career?.debutYear}–${career?.lastYear}`;
  return `<section id="playerBackground" class="player-life" tabindex="-1" aria-labelledby="playerBackgroundTitle">
    <h3 id="playerBackgroundTitle">Football background</h3>
    ${path ? `<p class="small muted">Fictional pre-pro history</p><div class="player-life-school">
      <article><small class="muted">High school</small><h4>${escapeHtml(path.highSchool)}</h4><p>${escapeHtml(`${player.name} ${path.schoolRole}.`)}</p>
      ${path.schoolHighlight ? `<p class="player-life-highlight">${escapeHtml(path.schoolHighlight)}</p>` : ""}
      ${path.schoolMoment ? `<p>${escapeHtml(path.schoolMoment)}${path.schoolContext ? ` ${escapeHtml(path.schoolContext)}` : ""}</p>` : ""}</article>
      <article><small class="muted">College</small><h4>${escapeHtml(path.college)}</h4><p>${escapeHtml(`${path.route} In college, he ${path.collegeRole}. ${path.achievement}`)}</p>
      ${path.collegeCraft ? `<p class="player-life-highlight">${escapeHtml(path.collegeCraft)}</p>` : ""}
      <p class="player-life-skill"><span>Skill developed in college</span><strong>${escapeHtml(path.ratingLabel)}</strong></p></article></div>`
      : player.profile?.college ? `<p>College recorded as ${escapeHtml(player.profile.college)}.</p>` : `<p class="small">No pre-pro history recorded.</p>`}
    <section class="player-life-career"><h4>League career</h4>${career ? `<dl>
      <div><dt>Recorded seasons</dt><dd>${escapeHtml(career.seasons)} · ${escapeHtml(yearText)}</dd></div>
      <div><dt>Games started</dt><dd>${escapeHtml(career.starts)}${Number.isFinite(career.games) ? ` of ${escapeHtml(career.games)}` : ""}</dd></div>
      <div><dt>Awards</dt><dd>${escapeHtml(career.awards)}</dd></div>
      <div><dt>Championship seasons</dt><dd>${escapeHtml(career.titles)}</dd></div></dl>
      ${career.best ? `<p class="small player-life-best">Career high: ${escapeHtml(career.best.value)} ${escapeHtml(career.best.label)} (${escapeHtml(career.best.year)}).</p>` : ""}
      ${chapters.length ? `<details class="team-detail player-career-chapters"><summary>Career milestones</summary><ol class="player-life-updates">${chapters.map(({ year, kind, text }) => `<li>
        <div><strong>${escapeHtml(kind)}</strong><span>${escapeHtml(year)}</span></div>
        <p>${escapeHtml(text)}</p></li>`).join("")}</ol></details>` : ""}` : '<p class="small">No league appearances recorded.</p>'}</section>
    ${training}
    ${updates.length ? `<section><h4>Player updates</h4><ol class="player-life-updates">${updates.map(update => `<li>
      <div><strong>${escapeHtml(update.kind)}</strong><span>${escapeHtml(update.year)}${update.week == null ? "" : ` · Week ${escapeHtml(update.week)}`}</span></div>
      <p>${escapeHtml(update.kind === "Award" ? playerAwardLabel(update.text) : update.text)}</p><small>${escapeHtml(update.source)}</small></li>`).join("")}</ol></section>` : ""}
  </section>`;
}
