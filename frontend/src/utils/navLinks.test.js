import { googleMapsPlace, googleMapsDirections, appleMapsDirections, appleMapsPlace, coordinateText, APPLE_MODES } from './navLinks';
import { formatDistance, formatDuration, stepKey } from './routeFormat';

test('Google Maps links carry the exact complaint coordinates in lat,lng order', () => {
  expect(googleMapsPlace(11.0168, 76.9558)).toBe('https://www.google.com/maps/search/?api=1&query=11.0168,76.9558');
  expect(googleMapsDirections(11.0168, 76.9558, 'walking')).toBe('https://www.google.com/maps/dir/?api=1&destination=11.0168,76.9558&travelmode=walking');
  expect(googleMapsDirections(11.0168, 76.9558, 'cycling')).toContain('travelmode=bicycling');
});

test('Apple Maps supports driving and walking only, and never produces a link for cycling', () => {
  expect(APPLE_MODES).toEqual(['driving', 'walking']);
  expect(appleMapsDirections(11.0168, 76.9558, 'driving')).toBe('https://maps.apple.com/?daddr=11.0168,76.9558&dirflg=d');
  expect(appleMapsDirections(11.0168, 76.9558, 'walking')).toContain('dirflg=w');
  expect(appleMapsDirections(11.0168, 76.9558, 'cycling')).toBeNull();
  expect(appleMapsPlace(11.0168, 76.9558)).toContain('ll=11.0168,76.9558');
});

test('invalid or swapped coordinates never produce a link', () => {
  expect(googleMapsPlace(95, 10)).toBeNull();
  expect(googleMapsPlace(10, 190)).toBeNull();
  expect(googleMapsDirections(0, 0)).toBeNull();
  expect(appleMapsDirections(NaN, 10)).toBeNull();
  expect(coordinateText(200, 5)).toBe('');
  expect(coordinateText(11.0168, 76.9558)).toBe('11.016800, 76.955800');
});

test('distance and time are formatted from the provider values only', () => {
  expect(formatDistance(250)).toBe('250 m');
  expect(formatDistance(1520)).toBe('1.52 km');
  expect(formatDistance(23000)).toBe('23.0 km');
  expect(formatDistance(null)).toBe('');
  expect(formatDuration(40)).toBe('1 min');
  expect(formatDuration(3600)).toBe('1 h');
  expect(formatDuration(5400)).toBe('1 h 30 min');
  expect(formatDuration(undefined)).toBe('');
});

test('route maneuvers map to translation keys, unknown ones to "continue"', () => {
  expect(stepKey({ type: 'depart' })).toBe('route.depart');
  expect(stepKey({ type: 'arrive' })).toBe('route.arrive');
  expect(stepKey({ type: 'turn', modifier: 'slight left' })).toBe('route.turn.slight_left');
  expect(stepKey({ type: 'turn', modifier: 'uturn' })).toBe('route.turn.uturn');
  expect(stepKey({ type: 'new name', modifier: 'straight' })).toBe('route.continue');
  expect(stepKey({ type: 'roundabout' })).toBe('route.roundabout');
});
