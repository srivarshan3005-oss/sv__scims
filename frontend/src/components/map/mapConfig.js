// Map configuration. Defaults use the public OpenStreetMap tile server, whose usage policy applies:
// keep the attribution, do not bulk-download tiles, and move to your own tile server for heavy traffic.
// Override with REACT_APP_TILE_URL / REACT_APP_TILE_ATTRIBUTION (for example a self-hosted tile server).

export const TILE_URL = process.env.REACT_APP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION = process.env.REACT_APP_TILE_ATTRIBUTION
  || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export const MAX_ZOOM = 19;

/**
 * Where an EMPTY map is centred so the person can start placing a pin. This is a view only: it is never stored,
 * never drawn as a marker and never submitted as a complaint location.
 */
function parseView() {
  const raw = process.env.REACT_APP_MAP_DEFAULT_CENTER;           // "lat,lng"
  if (raw) {
    const [a, b] = raw.split(',').map((x) => Number(x.trim()));
    if (Number.isFinite(a) && Number.isFinite(b) && a >= -90 && a <= 90 && b >= -180 && b <= 180) return [a, b];
  }
  return [22.9, 79.6];                                              // whole-country overview
}
export const DEFAULT_VIEW_CENTER = parseView();
export const DEFAULT_VIEW_ZOOM = Number(process.env.REACT_APP_MAP_DEFAULT_ZOOM) || 5;
