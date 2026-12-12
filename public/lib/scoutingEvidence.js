export function scoutingGrades(baseline, club) {
  const publicOverall = Number.isFinite(baseline) ? baseline : null;
  const clubOverall = Number.isFinite(club) ? club : null;
  const difference = clubOverall === null || publicOverall === null ? null : clubOverall - publicOverall;
  return { publicOverall, clubOverall, difference };
}

export function lastFiledScoutingReport(reports, playerId) {
  const report = reports?.find((week) => week?.evaluations?.some((entry) => entry?.playerId === playerId));
  return Number.isInteger(report?.year) && Number.isInteger(report.week) ? { year: report.year, week: report.week } : null;
}

export function nextScoutingVisit(prospect, { points, reportThresholds } = {}) {
  const remaining = Number.isInteger(points) ? Math.max(0, points) : 0;
  const invested = Number.isInteger(prospect?.pointsSpent) ? Math.max(0, prospect.pointsSpent) : 0;
  const milestones = [
    { label: "interview", available: prospect?.flags?.makeup, threshold: reportThresholds?.interview },
    { label: "medical review", available: prospect?.flags?.medical, threshold: reportThresholds?.medical }
  ];
  const next = milestones.find((milestone) => !milestone.available && Number.isInteger(milestone.threshold) && milestone.threshold > 0);
  const required = next ? Math.max(1, next.threshold - invested) : null;
  return {
    spend: Math.min(remaining, 60, required ?? 10),
    required,
    milestone: next?.label ?? null
  };
}
