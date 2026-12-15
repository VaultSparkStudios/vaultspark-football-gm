const PLAYER_AWARD_LABELS = {
  MVP: "Most Valuable Player",
  OPOY: "Offensive Player of the Year",
  DPOY: "Defensive Player of the Year",
  OROY: "Offensive Rookie of the Year",
  DROY: "Defensive Rookie of the Year",
  ROY: "Rookie of the Year",
  CPOY: "Comeback Player of the Year",
  MostImproved: "Most Improved Player",
  BestQB: "Best Quarterback",
  AllPro1: "First-team All-Pro",
  AllPro2: "Second-team All-Pro",
  AllPro3: "Third-team All-Pro",
  ProBowl: "All-Star selection",
  "SuperBowl.MVP": "Championship Game MVP"
};

export function playerAwardLabel(award) {
  return Object.hasOwn(PLAYER_AWARD_LABELS, award) ? PLAYER_AWARD_LABELS[award] : award;
}
