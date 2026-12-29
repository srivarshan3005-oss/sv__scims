import { geoAPI } from '../api';

/** Normalises the backend geocoder envelope. `available:false` means the provider could not be reached. */
const unwrap = (res) => res?.data?.data || { available: false, reason: 'PROVIDER_UNAVAILABLE', places: [] };

export async function reverseGeocode(lat, lng, lang) {
  try { return unwrap(await geoAPI.reverse(lat, lng, lang)); }
  catch (e) { return { available: false, reason: 'PROVIDER_UNAVAILABLE', places: [] }; }
}

export async function searchPlaces(q, lang) {
  try { return unwrap(await geoAPI.search(q, lang)); }
  catch (e) { return { available: false, reason: e?.response?.status === 429 ? 'RATE_LIMITED' : 'PROVIDER_UNAVAILABLE', places: [] }; }
}

export async function fetchRoute(from, to, profile) {
  try {
    const res = await geoAPI.route(from.latitude, from.longitude, to.latitude, to.longitude, profile);
    return unwrap(res);
  } catch (e) { return { available: false, reason: 'PROVIDER_UNAVAILABLE' }; }
}
