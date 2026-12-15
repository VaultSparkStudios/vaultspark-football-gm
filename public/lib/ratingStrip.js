const categories = [
  ["athleticism", "Athleticism"], ["technique", "Technique"],
  ["footballIq", "Football IQ"], ["instincts", "Instincts"]
];

export function ratingStrip(player, view) {
  const ratings = view === "groups"
    ? categories.map(([key, label]) => ({ label, value: player.attributes?.categories?.[key] }))
    : view === "strengths" ? player.attributes?.topAbilities : player.keyRatings?.slice(0, 3);
  const strip = Object.assign(document.createElement("div"), { className: "rating-strip" });
  for (const { label, value, derived } of ratings || []) {
    if (!Number.isFinite(value)) continue;
    const name = derived ? `${label} (est.)` : label;
    const item = Object.assign(document.createElement("span"), { className: "rating-strip-ability" });
    item.append(Object.assign(document.createElement("span"), { textContent: name }),
      Object.assign(document.createElement("b"), { textContent: value }));
    if (view !== "strengths") {
      const meter = Object.assign(document.createElement("meter"), { min: 0, max: 99, value });
      meter.setAttribute("aria-label", name);
      item.append(meter);
    }
    strip.append(item);
  }
  return strip.childElementCount ? strip : "–";
}
