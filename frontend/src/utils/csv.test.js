import { toCsv, csvCell } from './csv';

test('quotes cells that contain commas, quotes or line breaks', () => {
  expect(csvCell('a,b')).toBe('"a,b"');
  expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  expect(csvCell('x\ny')).toBe('"x\ny"');
  expect(csvCell(null)).toBe('');
});

test('neutralises spreadsheet formulas', () => {
  expect(csvCell('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
  expect(csvCell('+1')).toBe("'+1");
  expect(csvCell('@cmd')).toBe("'@cmd");
  expect(csvCell('-5')).toBe("'-5");
});

test('builds header and rows with CRLF', () => {
  const out = toCsv([{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }], [{ a: 1, b: 'x' }, { a: 2, b: 'y,z' }]);
  expect(out).toBe('A,B\r\n1,x\r\n2,"y,z"');
});
