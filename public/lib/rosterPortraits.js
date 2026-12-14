import { actionCoordinator } from "./actionCoordinator.js";
import { state } from "./appState.js";
import { hasOpenModal } from "./modalManager.js";
import { buildPlayerPortraitSvg } from "./playerPortrait.js";

const tables = new WeakMap();
const QUIET_MS = 350;

export function mountRosterPortraits(table, players) {
  tables.get(table)?.();
  const visible = () => table.closest(".tab-panel.active");
  if (!globalThis.IntersectionObserver || !visible()) return;
  const roster = new Map(players.map(player => [player.id, player]));
  const pending = new Set();
  let quietUntil = performance.now() + QUIET_MS;
  let scheduled = false;
  let stopped = false;

  function stop() {
    stopped = true;
    observer.disconnect();
    document.removeEventListener("pointerdown", onInput, true);
    document.removeEventListener("keydown", onInput, true);
  }

  function onInput() {
    quietUntil = performance.now() + QUIET_MS;
  }

  function drawNext(deadline) {
    scheduled = false;
    if (stopped) return;
    if (!table.isConnected) return stop();
    if (!visible() || !pending.size) return;

    // A thumbnail uses the dossier's renderer. Give foreground actions time
    // to finish before starting that synchronous work for a roster row.
    const untilQuiet = quietUntil - performance.now();
    if (untilQuiet > 0 || state.simControl.active || actionCoordinator.activeKeys().length
      || state.playerProfilePending || state.activePlayerId || hasOpenModal()) {
      schedule(Math.max(125, untilQuiet));
      return;
    }
    if (deadline && !deadline.didTimeout && deadline.timeRemaining() < 12) {
      schedule(16);
      return;
    }

    const slot = pending.values().next().value;
    pending.delete(slot);
    observer.unobserve(slot);
    const player = roster.get(slot.dataset.portraitId);
    if (slot.isConnected && player?.appearance) {
      slot.innerHTML = buildPlayerPortraitSvg({ ...player, visualFrame: {} }, { headOnly: true, idSuffix: `-${table.id}` });
    }
    if (pending.size) schedule(70);
  }

  function schedule(delay = 0) {
    if (scheduled || stopped) return;
    scheduled = true;
    setTimeout(() => {
      if (stopped) return;
      if (globalThis.requestIdleCallback) requestIdleCallback(drawNext, { timeout: 400 });
      else requestAnimationFrame(() => drawNext());
    }, delay);
  }

  const observer = new IntersectionObserver(entries => {
    if (stopped) return;
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) pending.add(target);
      else pending.delete(target);
    }
    if (pending.size && visible()) schedule();
  });
  tables.set(table, stop);
  document.addEventListener("pointerdown", onInput, true);
  document.addEventListener("keydown", onInput, true);
  for (const button of table.querySelectorAll("button.link-btn[data-player-id]")) {
    const id = button.dataset.playerId;
    if (!roster.get(id)?.appearance) continue;
    let portrait = button.querySelector(":scope > .roster-portrait");
    if (!portrait) {
      portrait = document.createElement("span");
      portrait.className = "roster-portrait";
      portrait.setAttribute("aria-hidden", "true");
      button.prepend(portrait);
    } else if (portrait.dataset.portraitId !== id) {
      portrait.replaceChildren();
    }
    portrait.dataset.portraitId = id;
    observer.observe(portrait);
  }
}
