import {
  validateCoordinates, accuracyBand, showAccuracyCircle, geoErrorKind, betterReading, clusterItems, boundsOf,
  project, markerSpec, escapeHtml, formatCoordinates, osmLink, hasLocation,
} from './geo';

describe('validateCoordinates', () => {
  test('accepts real coordinates and the inclusive boundaries', () => {
    expect(validateCoordinates(11.0168, 76.9558).ok).toBe(true);
    expect(validateCoordinates(90, 180).ok).toBe(true);
    expect(validateCoordinates(-90, -180).ok).toBe(true);
  });
  test('rejects out of range, missing, NaN and the 0,0 placeholder', () => {
    expect(validateCoordinates(90.0001, 0.5).code).toBe('latitude');
    expect(validateCoordinates(-90.0001, 0.5).code).toBe('latitude');
    expect(validateCoordinates(10, 180.0001).code).toBe('longitude');
    expect(validateCoordinates(10, -180.0001).code).toBe('longitude');
    expect(validateCoordinates(null, 10).code).toBe('missing');
    expect(validateCoordinates('', '').code).toBe('missing');
    expect(validateCoordinates(NaN, 10).code).toBe('latitude');
    expect(validateCoordinates(0, 0).code).toBe('null_island');
    expect(validateCoordinates(0, 0.1).ok).toBe(true);
  });
  test('hasLocation never treats the India fallback as a stored location', () => {
    expect(hasLocation({ latitude: null, longitude: null })).toBe(false);
    expect(hasLocation(undefined)).toBe(false);
  });
});

describe('accuracy', () => {
  test('bands match the server', () => {
    expect(accuracyBand(null)).toBe('UNKNOWN');
    expect(accuracyBand(-1)).toBe('UNKNOWN');
    expect(accuracyBand(20)).toBe('GOOD');
    expect(accuracyBand(20.1)).toBe('FAIR');
    expect(accuracyBand(100)).toBe('FAIR');
    expect(accuracyBand(100.1)).toBe('POOR');
  });
  test('circle only for plain GPS within a sensible size', () => {
    expect(showAccuracyCircle('GPS', 15)).toBe(true);
    expect(showAccuracyCircle('GPS', 0.5)).toBe(false);
    expect(showAccuracyCircle('GPS', 6000)).toBe(false);
    expect(showAccuracyCircle('MANUAL', 15)).toBe(false);
    expect(showAccuracyCircle('GPS_ADJUSTED', 15)).toBe(false);
    expect(showAccuracyCircle('GPS', null)).toBe(false);
  });
  test('betterReading keeps the most accurate fix', () => {
    const a = { accuracy: 50 }, b = { accuracy: 8 }, c = { accuracy: 30 };
    expect(betterReading(null, a)).toBe(a);
    expect(betterReading(a, b)).toBe(b);
    expect(betterReading(b, c)).toBe(b);
    expect(betterReading(a, { accuracy: undefined })).toBe(a);
    expect(betterReading(a, null)).toBe(a);
  });
  test('geolocation error codes', () => {
    expect(geoErrorKind(1)).toBe('denied');
    expect(geoErrorKind(2)).toBe('unavailable');
    expect(geoErrorKind(3)).toBe('timeout');
    expect(geoErrorKind(99)).toBe('unavailable');
  });
});

describe('clustering', () => {
  const near = Array.from({ length: 5 }, (_, i) => ({ id: i, latitude: 11.0168 + i * 0.0001, longitude: 76.9558 }));
  const far = [{ id: 99, latitude: 12.9716, longitude: 77.5946 }];
  test('nearby points merge at low zoom and split at high zoom', () => {
    expect(clusterItems([...near, ...far], 8).length).toBe(2);
    expect(clusterItems([...near, ...far], 20).length).toBe(6);
  });
  test('counts and centroid are right', () => {
    const c = clusterItems(near, 8)[0];
    expect(c.count).toBe(5);
    expect(c.latitude).toBeCloseTo(11.0170, 4);
  });
  test('points without a valid location are ignored', () => {
    expect(clusterItems([{ latitude: null, longitude: null }, { latitude: 0, longitude: 0 }], 10)).toHaveLength(0);
  });
  test('identical coordinates stay together even at maximum zoom', () => {
    const same = [{ latitude: 10, longitude: 10 }, { latitude: 10, longitude: 10 }];
    expect(clusterItems(same, 19)).toHaveLength(1);
  });
  test('handles a few thousand points quickly', () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({ latitude: 10 + (i % 100) * 0.001, longitude: 77 + Math.floor(i / 100) * 0.001 }));
    const t = Date.now();
    const out = clusterItems(many, 12);
    expect(out.length).toBeGreaterThan(0);
    expect(Date.now() - t).toBeLessThan(1000);
  });
});

describe('misc helpers', () => {
  test('boundsOf', () => {
    expect(boundsOf([])).toBeNull();
    expect(boundsOf([{ latitude: 1, longitude: 2 }, { latitude: 3, longitude: -4 }])).toEqual({ south: 1, west: -4, north: 3, east: 2 });
  });
  test('project origin', () => {
    const p = project(0, -180, 0);
    expect(p.x).toBeCloseTo(0, 5);
    expect(p.y).toBeCloseTo(128, 5);
  });
  test('marker spec encodes priority beyond colour', () => {
    expect(markerSpec('PENDING', 'URGENT').glyph).toBe('!');
    expect(markerSpec('PENDING', 'LOW').size).toBeLessThan(markerSpec('PENDING', 'URGENT').size);
    expect(markerSpec('???', '???').colour).toBe('#2563eb');
  });
  test('escapeHtml blocks markup injection', () => {
    expect(escapeHtml('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(escapeHtml(null)).toBe('');
  });
  test('formatting and links', () => {
    expect(formatCoordinates(11.016844, 76.955833)).toBe('11.016844, 76.955833');
    expect(osmLink(11.5, 76.5)).toContain('openstreetmap.org');
  });
});
