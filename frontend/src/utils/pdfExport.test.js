import { TextEncoder, TextDecoder } from 'util';
global.TextEncoder = global.TextEncoder || TextEncoder;
global.TextDecoder = global.TextDecoder || TextDecoder;

import { buildTablePdf, latin1, hasNonLatin } from './pdfExport';

beforeAll(() => { HTMLCanvasElement.prototype.getContext = () => null; });

const readBytes = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(new Uint8Array(r.result)); r.onerror = rej; r.readAsArrayBuffer(blob); });

test('latin1 replaces characters the built-in PDF font cannot draw', () => {
  expect(latin1('Road \u0b9a\u0bc6')).toBe('Road ??');
  expect(latin1('caf\u00e9')).toBe('caf\u00e9');
  expect(hasNonLatin([{ a: '\u0b9a' }], [{ key: 'a' }])).toBe(true);
  expect(hasNonLatin([{ a: 'abc' }], [{ key: 'a' }])).toBe(false);
});

test('builds a real PDF file', async () => {
  const blob = await buildTablePdf({ title: 'Test report', subtitle: 'unit test', columns: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }],
    rows: [{ a: 1, b: 'one' }, { a: 2, b: 'two' }] });
  const bytes = await readBytes(blob);
  expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
  expect(bytes.length).toBeGreaterThan(800);
  expect(String.fromCharCode(...bytes.slice(-8))).toContain('%%EOF');
});
