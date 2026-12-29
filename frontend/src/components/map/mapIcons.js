import L from 'leaflet';
import { markerSpec, escapeHtml } from '../../utils/geo';

/** Teardrop pin: fill = status, size/ring/"!" = priority, dashed outline = SLA overdue. */
export function pinSvg(status, priority, overdue) {
  const s = markerSpec(status, priority, overdue);
  const w = s.size, h = Math.round(s.size * 1.35);
  const rings = s.ring > 0 ? `<circle cx="12" cy="11" r="${9 + s.ring}" fill="none" stroke="${s.colour}" stroke-width="1.2" opacity=".55"/>` : '';
  const dash = s.overdue ? ' stroke-dasharray="3 2"' : '';
  const glyph = s.glyph ? `<text x="12" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="${s.colour}">${s.glyph}</text>` : '<circle cx="12" cy="11" r="4" fill="#fff"/>';
  return { w, h, html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 30 40" width="${w}" height="${h}" aria-hidden="true" focusable="false">${rings}<path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 22 12 22s12-13 12-22C24 5.4 18.6 0 12 0z" fill="${s.colour}" stroke="#fff" stroke-width="1.6"${dash}/>${glyph}</svg>` };
}

export function pinIcon(status, priority, overdue) {
  const { w, h, html } = pinSvg(status, priority, overdue);
  return L.divIcon({ className: 'scims-pin', html, iconSize: [w, h], iconAnchor: [w / 2, h], popupAnchor: [0, -h + 4] });
}

export function clusterIcon(count) {
  const size = count < 10 ? 38 : count < 100 ? 46 : 54;
  const label = count > 999 ? '999+' : String(count);
  return L.divIcon({
    className: 'scims-cluster',
    html: `<div class="scims-cluster-inner" style="width:${size}px;height:${size}px;line-height:${size}px">${escapeHtml(label)}</div>`,
    iconSize: [size, size], iconAnchor: [size / 2, size / 2],
  });
}

/** Draggable pin used by the location picker (neutral colour; it is a proposal, not a complaint yet). */
export function pickerIcon() {
  const html = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 30 40" width="36" height="48" aria-hidden="true" focusable="false"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 22 12 22s12-13 12-22C24 5.4 18.6 0 12 0z" fill="#7c3aed" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="11" r="4" fill="#fff"/></svg>';
  return L.divIcon({ className: 'scims-pin scims-pin-picker', html, iconSize: [36, 48], iconAnchor: [18, 48] });
}
