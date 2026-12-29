// Real PDF files, generated in the browser (jsPDF), loaded only when someone presses the button.
// jsPDF's built-in fonts cover Latin-1 only, so characters outside it (e.g. Tamil) are replaced by "?" and the file says so.
// Use the CSV export when exact non-Latin text is needed.

// eslint-disable-next-line no-control-regex
const LATIN1 = /[^\u0000-\u00ff]/g;

export function latin1(value) {
  const s = value == null ? '' : String(value);
  return s.replace(LATIN1, '?');
}

export const hasNonLatin = (rows, columns) => rows.some((r) => columns.some((c) => LATIN1.test(String(r[c.key] ?? ''))));

/**
 * @param {{title:string, subtitle?:string, columns:{key:string,label:string}[], rows:object[], note?:string}} spec
 * @returns {Promise<Blob>} the PDF
 */
export async function buildTablePdf({ title, subtitle, columns, rows, note }) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  doc.setFontSize(16); doc.text(latin1(title), 40, 44);
  doc.setFontSize(9);
  const lines = [subtitle, `Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`].filter(Boolean);
  lines.forEach((l, i) => doc.text(latin1(l), 40, 62 + i * 12));
  autoTable(doc, {
    startY: 62 + lines.length * 12 + 8,
    head: [columns.map((c) => latin1(c.label))],
    body: rows.map((r) => columns.map((c) => latin1(r[c.key]))),
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [30, 64, 120] },
  });
  const flags = [];
  if (hasNonLatin(rows, columns)) flags.push('Some characters outside Latin-1 (for example Tamil) are shown as "?". Use the CSV export for the exact text.');
  if (note) flags.push(note);
  if (flags.length) {
    doc.setFontSize(8);
    const y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 100) + 16;
    flags.forEach((f, i) => doc.text(latin1(f), 40, y + i * 11));
  }
  return doc.output('blob');
}
