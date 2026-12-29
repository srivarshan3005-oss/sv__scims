// Pure geographic helpers (no React, no Leaflet) so they can be unit-tested without a browser.

export const MAX_ACCURACY_M = 100000;
export const GOOD_ACCURACY_M = 20;
export const FAIR_ACCURACY_M = 100;

export const isValidLatitude = (v) => typeof v === 'number' && Number.isFinite(v) && v >= -90 && v <= 90;
export const isValidLongitude = (v) => typeof v === 'number' && Number.isFinite(v) && v >= -180 && v <= 180;

/** @returns {{ok:boolean, code?:string}} code is one of: missing, latitude, longitude, null_island */
export function validateCoordinates(lat, lng) {
  if (lat == null || lng == null || lat === '' || lng === '') return { ok: false, code: 'missing' };
  const a = Number(lat), b = Number(lng);
  if (!isValidLatitude(a)) return { ok: false, code: 'latitude' };
  if (!isValidLongitude(b)) return { ok: false, code: 'longitude' };
  if (a === 0 && b === 0) return { ok: false, code: 'null_island' };
  return { ok: true };
}

export const hasLocation = (c) => !!c && validateCoordinates(c.latitude, c.longitude).ok;

/** GOOD (<=20 m), FAIR (<=100 m), POOR (>100 m) or UNKNOWN. Same bands as the server. */
export function accuracyBand(metres) {
  if (metres == null || !Number.isFinite(Number(metres)) || Number(metres) < 0) return 'UNKNOWN';
  const m = Number(metres);
  if (m <= GOOD_ACCURACY_M) return 'GOOD';
  if (m <= FAIR_ACCURACY_M) return 'FAIR';
  return 'POOR';
}

/** An accuracy circle is only meaningful for a real GPS reading of a sensible size. */
export const showAccuracyCircle = (source, metres) =>
  source === 'GPS' && Number.isFinite(Number(metres)) && Number(metres) >= 1 && Number(metres) <= 5000;

export const formatCoordinates = (lat, lng, digits = 6) =>
  `${Number(lat).toFixed(digits)}, ${Number(lng).toFixed(digits)}`;

export const osmLink = (lat, lng, zoom = 18) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`;

/** Maps a GeolocationPositionError.code (1,2,3) to a translation key suffix. */
export function geoErrorKind(code) {
  if (code === 1) return 'denied';
  if (code === 3) return 'timeout';
  return 'unavailable';
}

/** Keep the most accurate of several readings (smallest accuracy value wins; a missing accuracy is worst). */
export function betterReading(best, next) {
  if (!next) return best;
  if (!best) return next;
  const a = Number.isFinite(best.accuracy) ? best.accuracy : Infinity;
  const b = Number.isFinite(next.accuracy) ? next.accuracy : Infinity;
  return b < a ? next : best;
}

// ---- Web Mercator helpers for clustering ----
const TILE = 256;
const clampLat = (lat) => Math.max(-85.0511287798, Math.min(85.0511287798, lat));

export function project(lat, lng, zoom) {
  const scale = TILE * Math.pow(2, zoom);
  const s = Math.sin((clampLat(lat) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale };
}

/**
 * Grid clustering in screen space: points whose projected pixel positions fall in the same radius x radius cell
 * share a cluster. O(n), which keeps thousands of markers responsive.
 * @param {Array<{latitude:number, longitude:number}>} items
 * @returns {Array<{key:string, latitude:number, longitude:number, count:number, items:Array}>}
 */
export function clusterItems(items, zoom, radiusPx = 56) {
  const cells = new Map();
  for (const it of items) {
    if (!hasLocation(it)) continue;
    const p = project(it.latitude, it.longitude, zoom);
    const key = `${Math.floor(p.x / radiusPx)}:${Math.floor(p.y / radiusPx)}`;
    let c = cells.get(key);
    if (!c) { c = { key, sumLat: 0, sumLng: 0, items: [] }; cells.set(key, c); }
    c.sumLat += it.latitude; c.sumLng += it.longitude; c.items.push(it);
  }
  return Array.from(cells.values()).map((c) => ({
    key: c.key, latitude: c.sumLat / c.items.length, longitude: c.sumLng / c.items.length,
    count: c.items.length, items: c.items,
  }));
}

export function boundsOf(items) {
  const pts = items.filter(hasLocation);
  if (pts.length === 0) return null;
  let s = 90, w = 180, n = -90, e = -180;
  for (const p of pts) {
    s = Math.min(s, p.latitude); n = Math.max(n, p.latitude);
    w = Math.min(w, p.longitude); e = Math.max(e, p.longitude);
  }
  return { south: s, west: w, north: n, east: e };
}

// ---- Marker styling: status = colour, priority = size/ring/glyph (so meaning never relies on colour alone) ----
export const STATUS_COLOURS = {
  PENDING: '#d97706', IN_PROGRESS: '#2563eb', RESOLVED: '#16a34a', REJECTED: '#dc2626', CLOSED: '#64748b',
};
export const PRIORITY_STYLE = {
  LOW: { size: 26, ring: 0, glyph: '' },
  MEDIUM: { size: 30, ring: 0, glyph: '' },
  HIGH: { size: 34, ring: 2, glyph: '' },
  URGENT: { size: 38, ring: 3, glyph: '!' },
};

export function markerSpec(status, priority, overdue = false) {
  const colour = STATUS_COLOURS[status] || '#2563eb';
  const p = PRIORITY_STYLE[priority] || PRIORITY_STYLE.MEDIUM;
  return { colour, size: p.size, ring: p.ring, glyph: p.glyph, overdue: !!overdue };
}

/** Escapes text before it is placed into HTML strings (Leaflet divIcon / popups). */
export const escapeHtml = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
