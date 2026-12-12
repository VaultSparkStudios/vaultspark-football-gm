// S113 lazy island: the Co-GM Brief drawer and the packet its copy/download buttons export.
import { state } from "./appState.js";
import { escapeHtml, humanizeId } from "./appCore.js";
import { buildCoGmBriefingPacket, coGmProposalRequest, previewCoGmProposal } from "./coGmBriefing.js";

const proposalButtons = new Set(["coGmRequestBtn", "coGmPreviewBtn", "coGmReviewBtn"]);

export async function handleCoGmProposalClick(buttonId, reviewDecision) {
  if (!proposalButtons.has(buttonId)) return;
  const status = document.getElementById("coGmProposalStatus");
  const review = document.getElementById("coGmReviewBtn");
  if (buttonId === "coGmReviewBtn" && review.disabled) return;
  const packet = currentCoGmBriefingPacket();
  try {
    if (buttonId === "coGmRequestBtn") {
      const request = coGmProposalRequest(packet);
      if (!request) throw new Error("There is no current decision to send.");
      try {
        await navigator.clipboard.writeText(request);
        status.textContent = "Proposal request copied.";
      } catch {
        status.textContent = request;
      }
      return;
    }
    const input = document.getElementById("coGmProposalInput");
    const proposal = previewCoGmProposal(input.value, packet);
    const { label, effect } = proposal.choice;
    status.textContent = effect ? `${label}. ${effect}` : label;
    review.hidden = false;
    if (buttonId === "coGmReviewBtn") {
      review.disabled = true;
      await reviewDecision(proposal);
    }
  } catch (error) {
    status.textContent = error.message;
    review.hidden = true;
  } finally {
    review.disabled = false;
  }
}

export function currentCoGmBriefingPacket() {
  return buildCoGmBriefingPacket({
    dashboard: state.dashboard || {},
    newsRows: state.newsRows || [],
    pendingDecision: state.mobilePendingDecision || state.dashboard?.gmDecisionQueue?.[0] || null,
    pendingChoice: state.mobilePendingDecisionChoice || null
  });
}

export function renderCoGmBriefingPanel() {
  const panel = document.getElementById("coGmBriefPanel");
  if (!panel) return;
  const packet = currentCoGmBriefingPacket();
  const command = packet.currentCommand;
  const receipts = packet.recentDecisionReceipts;
  const status = document.getElementById("coGmBriefStatus");
  const content = document.getElementById("coGmBriefContent");
  const proposal = document.getElementById("coGmProposal");
  const available = command.action === "choose-gm-decision" && Boolean(command.occurrenceKey) && command.choices.length > 0;
  if (proposal) proposal.hidden = !available;
  const context = available ? JSON.stringify([packet.authority.week, packet.authority.phase, command.occurrenceKey]) : "";
  if (proposal && proposal.dataset.context !== context) {
    proposal.dataset.context = context;
    const review = document.getElementById("coGmReviewBtn");
    if (review) review.hidden = true;
    const preview = document.getElementById("coGmProposalStatus");
    if (preview) preview.textContent = "";
  }
  if (status) status.textContent = `${packet.authority.teamName} · ${packet.authority.year ?? "—"} W${packet.authority.week ?? "—"}`;
  if (content) content.innerHTML = `
    <div class="history-card-grid">
      <div class="history-card-stat"><strong>Current command</strong><div>${escapeHtml(command.title)}</div><small>${command.blocking ? "Must be settled before you advance" : "Optional this week"}</small></div>
      <div class="history-card-stat"><strong>Pressure</strong><div>${escapeHtml(humanizeId(packet.pressure.ownerMandate) || "No mandate")}</div><small>${escapeHtml(packet.pressure.controlledTeamInjuries)} ${Number(packet.pressure.controlledTeamInjuries) === 1 ? "injury" : "injuries"} · ${escapeHtml(packet.pressure.rosterNeeds.length ? `needs ${packet.pressure.rosterNeeds.join(", ")}` : "no pressing need")}</small></div>
      <div class="history-card-stat"><strong>Your focus</strong><div>${escapeHtml(humanizeId(packet.architectThesis.focusPathId) || "Not declared")}</div><small>Version ${escapeHtml(packet.architectThesis.revision ?? "—")}</small></div>
      <div class="history-card-stat"><strong>Decision memory</strong><div>${escapeHtml(receipts.length)} logged decision${receipts.length === 1 ? "" : "s"}</div><small>${escapeHtml(receipts[0]?.declared || "No recorded declaration yet")}</small></div>
    </div>`;
}
