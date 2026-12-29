// External navigation links built ONLY from real coordinates. No distances, times or addresses are invented here.
import { validateCoordinates } from './geo';

const ok = (lat, lng) => validateCoordinates(Number(lat), Number(lng)).ok;
const ll = (lat, lng) => `${Number(lat)},${Number(lng)}`;

/** Google Maps: a pin at the destination. https://developers.google.com/maps/documentation/urls/get-started */
export const googleMapsPlace = (lat, lng) =>
  ok(lat, lng) ? `https://www.google.com/maps/search/?api=1&query=${ll(lat, lng)}` : null;

/** Google Maps directions to the destination (origin = the user's current location, chosen by Google). */
export const googleMapsDirections = (lat, lng, mode = 'driving') => {
  if (!ok(lat, lng)) return null;
  const travelmode = { driving: 'driving', walking: 'walking', cycling: 'bicycling' }[mode] || 'driving';
  return `https://www.google.com/maps/dir/?api=1&destination=${ll(lat, lng)}&travelmode=${travelmode}`;
};

/** Apple Maps. Its URL scheme supports driving (d), walking (w) and transit (r); there is no cycling flag, so none is offered. */
export const APPLE_MODES = ['driving', 'walking'];
export const appleMapsDirections = (lat, lng, mode = 'driving') => {
  if (!ok(lat, lng) || !APPLE_MODES.includes(mode)) return null;
  return `https://maps.apple.com/?daddr=${ll(lat, lng)}&dirflg=${mode === 'walking' ? 'w' : 'd'}`;
};

export const appleMapsPlace = (lat, lng) => (ok(lat, lng) ? `https://maps.apple.com/?ll=${ll(lat, lng)}&q=${ll(lat, lng)}` : null);

/** Plain text that pastes into any map app or chat. */
export const coordinateText = (lat, lng) => (ok(lat, lng) ? `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}` : '');

export const isAppleDevice = (ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') => /iPhone|iPad|iPod|Macintosh/.test(ua);
