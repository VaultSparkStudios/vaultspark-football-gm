import { buildDecisionAnthology } from "./decisionAnthology.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function controlledTeamId(dashboard = {}) {
  const team = dashboard.controlledTeam || {};
  return dashboard.controlledTeamId || team.teamId || team.abbrev || null;
}

export function buildDecisionArchiveModel({ dashboard = {}, transactions = [], pickOutcomes = [], selectedYear = null, limit = 12, availableYears = null } = {}) {
  const anthology = buildDecisionAnthology({
    teamId: controlledTeamId(dashboard),
    throughYear: dashboard.currentYear,
    architectLedger: dashboard.architectLedger || [],
    transactions,
    pickOutcomes,
    draftHistory: dashboard.draftHistory || [],
    limit
  });
  const years = availableYears || anthology.volumes.map((volume) => volume.seasonYear);
  const requested = Number(selectedYear);
  const activeYear = years.includes(requested) ? requested : years[0] ?? null;
  const volume = anthology.volumes.find((entry) => entry.seasonYear === activeYear) || null;
  return Object.freeze({
    schemaVersion: "1.0",
    kind: "decision-archive",
    status: anthology.status,
    seasonsObserved: anthology.seasonsObserved,
    years,
    activeYear,
    volume,
    disclaimer: anthology.disclaimer,
    disclosure: "The archive shows recorded weekly plans, trade decisions and draft picks."
  });
}

const SOURCE_LABELS = Object.freeze({ weeklyPlans: "weekly plans", gmChoices: "GM choices", trades: "trades", draftCalls: "draft calls" });

function renderDecisionCard(point, seasonYear) {
  const title = point.rank ? `#${point.rank} ${point.title}` : point.title;
  const playerLinks = point.careerSubjects?.length
    ? `<div class="row compact">
        ${point.careerSubjects.map(({ id, name }) => `<button type="button" class="link-btn" data-player-id="${escapeHtml(id)}">View ${escapeHtml(name)}'s career</button>`).join("")}
      </div>`
    : "";
  return `<article class="history-card decision-archive-card">
    <div class="history-card-top">
      <div class="history-card-title">
        <strong>${escapeHtml(title)}</strong>
        <div class="history-card-meta">${escapeHtml(point.sourceLabel || point.source)}${point.week ? ` · Week ${escapeHtml(point.week)}` : " · Offseason"}</div>
      </div>
      <div class="history-number-plate">${escapeHtml(String(seasonYear))}</div>
    </div>
    <div class="history-card-grid">
      <div class="history-card-stat"><strong>Declared</strong><div>${escapeHtml(point.declaredIntent)}</div></div>
      <div class="history-card-stat"><strong>Observed</strong><div>${escapeHtml(point.observedEvidence)}</div></div>
      <div class="history-card-stat"><strong>Next adaptation</strong><div>${escapeHtml(point.nextAdaptation)}</div></div>
      <div class="history-card-stat"><strong>Evidence</strong><div>${escapeHtml(point.evidenceState)} · ${escapeHtml(point.causalStatus)}</div></div>
    </div>
    ${playerLinks}
    <p class="small muted">${escapeHtml([point.whyRanked, point.limitations].filter(Boolean).join(" "))}</p>
  </article>`;
}

export function renderDecisionArchiveHtml(model = {}) {
  if (!model.volume) {
    return `<div class="history-empty">No recorded General Manager decisions are archived yet. Complete a weekly plan, trade, or draft call to open the first volume.</div>
      <p class="small muted">${escapeHtml(model.disclaimer || "Sparse seasons remain sparse; no result is inferred.")}</p>`;
  }
  const volume = model.volume;
  const missing = volume.missingSources?.length
    ? `<div class="history-chip-row">${volume.missingSources.map((source) => `<span class="history-chip">Missing ${escapeHtml(SOURCE_LABELS[source] || source)}</span>`).join("")}</div>`
    : `<div class="history-chip-row"><span class="history-chip">All four decision types recorded</span></div>`;
  const cards = volume.turningPoints?.length
    ? volume.turningPoints.map((point) => renderDecisionCard(point, volume.seasonYear)).join("")
    : `<div class="history-empty">This volume has records but no clear turning point.</div>`;
  const otherTrades = volume.otherTrades?.length
    ? `<details class="history-data-drawer decision-archive-trades">
        <summary>More trade decisions (${volume.otherTrades.length})</summary>
        <div class="history-gallery decision-archive-gallery">${volume.otherTrades.map((trade) => renderDecisionCard(trade, volume.seasonYear)).join("")}</div>
      </details>`
    : "";
  return `<div class="history-spotlight">
      <div class="history-spotlight-mark">
        <div class="history-spotlight-label">${escapeHtml(`Volume ${volume.seasonYear} · ${volume.status}`)}</div>
        <div class="history-spotlight-meta">${escapeHtml(`${volume.turningPointCount} recorded turning point${volume.turningPointCount === 1 ? "" : "s"} · ${volume.sourceCoverage}/4 decision types`)}</div>
      </div>
      ${missing}
    </div>
    <div class="history-gallery decision-archive-gallery">${cards}</div>
    ${otherTrades}
    <p class="small muted">${escapeHtml(model.disclosure)} ${escapeHtml(model.disclaimer)}</p>`;
}
