// Client-side CSV. Cells that a spreadsheet could execute as a formula are neutralised with a leading apostrophe.
const needsGuard = (s) => /^[=+\-@\t\r]/.test(s);

export function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (needsGuard(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(columns, rows) {
  const head = columns.map((c) => csvCell(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => csvCell(r[c.key])).join(','));
  return [head, ...body].join('\r\n');
}
