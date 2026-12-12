import { escapeHtml } from "./appCore.js";

export function renderDecisionFacts(facts) {
  return `<dl class="decision-facts">${facts.map(([label, value]) =>
    `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>`;
}
