/* Translation integrity: every key used by the code exists in both languages, Tamil mirrors English
 * exactly, placeholders match, and no page/component renders hard-coded English text. */
import fs from 'fs';
import path from 'path';
import { en, ta } from './translations';

const SRC = path.resolve(__dirname, '..');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  return d.isDirectory() ? walk(p) : [p];
});
const sources = walk(SRC).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js') && !f.includes(`${path.sep}i18n${path.sep}`));
const read = (f) => fs.readFileSync(f, 'utf8');

describe('translations', () => {
  test('Tamil has exactly the same keys as English', () => {
    const missingTa = Object.keys(en).filter((k) => !(k in ta));
    const extraTa = Object.keys(ta).filter((k) => !(k in en));
    expect(missingTa).toEqual([]);
    expect(extraTa).toEqual([]);
  });

  test('no empty translations and placeholders match between languages', () => {
    const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
    Object.keys(en).forEach((k) => {
      expect(String(ta[k] || '').trim()).not.toBe('');
      expect(`${k}: ${vars(ta[k])}`).toBe(`${k}: ${vars(en[k])}`);
    });
  });

  test('every literal t("key") used in the code exists', () => {
    const missing = [];
    sources.forEach((f) => {
      const code = read(f);
      for (const m of code.matchAll(/\bt\(\s*['"]([\w.-]*[\w-])['"]/g)) if (!(m[1] in en)) missing.push(`${path.relative(SRC, f)}: ${m[1]}`);
      for (const m of code.matchAll(/label:\s*'([a-z]+\.[\w.]+)'/g)) if (!(m[1] in en)) missing.push(`${path.relative(SRC, f)}: ${m[1]}`);
    });
    expect(missing).toEqual([]);
  });

  test('dynamic key families are complete (status, priority, map source/band, ...)', () => {
    const families = {
      'status.': ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'REJECTED', 'CLOSED'],
      'priority.': ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
      'map.source.': ['GPS', 'MANUAL', 'GPS_ADJUSTED', 'UNKNOWN'],
      'map.band.': ['GOOD', 'FAIR', 'POOR', 'UNKNOWN'],
      'map.err.': ['missing', 'latitude', 'longitude', 'null_island'],
      'map.gps.': ['denied', 'unavailable', 'timeout', 'insecure'],
      'ann.sev.': ['INFO', 'WARNING', 'URGENT'],
      'ann.aud.': ['ALL', 'CITIZENS', 'STAFF'],
      'sv.status.': ['DRAFT', 'OPEN', 'CLOSED'],
      'sv.type.': ['RATING', 'CHOICE', 'TEXT'],
    };
    Object.entries(families).forEach(([prefix, ids]) => ids.forEach((id) => {
      expect(`${prefix}${id}` in en).toBe(true);
      expect(`${prefix}${id}` in ta).toBe(true);
    }));
  });

  test('pages and components contain no hard-coded English text nodes or attributes', () => {
    const offenders = [];
    sources.forEach((f) => {
      const code = read(f);
      const rel = path.relative(SRC, f);
      if (/^(index|App)\.js$/.test(rel) || rel.startsWith('api') || rel.startsWith('utils') || rel.startsWith('theme')) return;
      for (const m of code.matchAll(/>([^<>{}\n]*[A-Za-z]{3,}[^<>{}\n]*)</g)) {
        const txt = m[1].trim();
        if (txt && !/[=;()?]|=>|^[A-Z][A-Z0-9 _-]*$/.test(txt) && !/^(SCIMS|OpenStreetMap|Leaflet|GPS)\b/.test(txt)) offenders.push(`${rel}: ${txt}`);
      }
      for (const m of code.matchAll(/\b(?:placeholder|aria-label|alt|title)="([^"]*[A-Za-z]{3,}[^"]*)"/g)) {
        if (!/^(English \/ தமிழ்|SCIMS)$/.test(m[1])) offenders.push(`${rel}: attr ${m[1]}`);
      }
    });
    expect(offenders).toEqual([]);
  });
});
