import { buildPlayerPortraitSvg } from "./playerPortrait.js";

const tables = new WeakMap();

export function mountRosterPortraits(table, players) {
  tables.get(table)?.disconnect();
  if (!globalThis.IntersectionObserver || !table.closest(".tab-panel.active")) return;
  const roster = new Map(players.map(player => [player.id, player]));
  const pending = [];
  let scheduled = false;
  const drawNext = () => {
    scheduled = false;
    const slot = pending.shift();
    const player = roster.get(slot?.dataset.portraitId);
    if (slot?.isConnected && player?.appearance && table.closest(".tab-panel.active")) {
      slot.innerHTML = buildPlayerPortraitSvg({ ...player, visualFrame: {} }, { headOnly: true, idSuffix: `-${table.id}` });
    }
    if (pending.length) schedule();
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    if (globalThis.requestIdleCallback) requestIdleCallback(drawNext, { timeout: 400 });
    else requestAnimationFrame(drawNext);
  };
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      pending.push(target);
    }
    if (pending.length) schedule();
  });
  tables.set(table, observer);
  for (const button of table.querySelectorAll("button.link-btn[data-player-id]")) {
    const id = button.dataset.playerId;
    if (!roster.get(id)?.appearance) continue;
    const portrait = document.createElement("span");
    portrait.className = "roster-portrait";
    portrait.dataset.portraitId = id;
    portrait.setAttribute("aria-hidden", "true");
    button.prepend(portrait);
    observer.observe(portrait);
  }
}
