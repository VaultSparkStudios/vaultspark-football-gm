// One pure grammar for current plan identity. Selection is context, never admission.
export function parseAuditPlanHeader(plan = '') {
  const source = String(plan).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trimStart();
  let header = '';
  let kind = null;
  const errors = [];
  if (source.startsWith('<!--')) {
    const end = source.indexOf('-->');
    if (end < 0) errors.push('header-unterminated');
    else { header = source.slice(4, end); kind = 'comment'; }
  } else {
    const lines = source.split('\n');
    if (/^#\s+\S/.test(lines[0] || '')) {
      kind = 'title';
      const kept = [lines[0]];
      for (const line of lines.slice(1)) {
        if (!line.trim() || /^\s*(?:Audit\s+)?source:\s*/i.test(line) || /^\s*Session\b/i.test(line)) kept.push(line);
        else break;
      }
      header = kept.join('\n');
    } else errors.push('header-required');
  }
  const sources = [...header.matchAll(/\bsource:\s*([^\s·]+)/gi)];
  const sessions = [...header.matchAll(/\bSession\b(?:\s+([^\s·]+))?/gi)];
  const auditSource = sources.length === 1 ? sources[0][1] : null;
  const rawSession = sessions.length === 1 ? sessions[0][1] : null;
  const session = /^\d+$/.test(rawSession || '') && Number.isSafeInteger(Number(rawSession)) && Number(rawSession) > 0 ? Number(rawSession) : null;
  if (sources.length !== 1) errors.push('source-count');
  else if (!/^docs\/AUDIT_[A-Za-z0-9_.-]+\.json$/.test(auditSource)) errors.push('source-path');
  if (sessions.length !== 1) errors.push('session-count');
  else if (session == null) errors.push('session-invalid');
  return { ok: errors.length === 0, kind, source: auditSource, session, sourceCount: sources.length, sessionCount: sessions.length, errors };
}
