// Formatting of values that come back from the routing provider. Nothing is estimated here.
export const formatDistance = (m) => (m == null ? '' : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`);

export const formatDuration = (s) => {
  if (s == null) return '';
  const mins = Math.max(1, Math.round(s / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
};

const TURNS = ['left', 'right', 'slight left', 'slight right', 'sharp left', 'sharp right', 'straight', 'uturn'];

/** Maps an OSRM maneuver to an i18n key plus the street name. Unknown maneuvers fall back to "continue". */
export function stepKey(step) {
  const type = step.type || '';
  const mod = step.modifier || '';
  if (type === 'depart') return 'route.depart';
  if (type === 'arrive') return 'route.arrive';
  if (type === 'roundabout' || type === 'rotary') return 'route.roundabout';
  if (type === 'turn' || type === 'end of road' || type === 'fork' || type === 'on ramp' || type === 'off ramp' || type === 'merge') {
    if (TURNS.includes(mod)) return `route.turn.${mod.replace(' ', '_')}`;
  }
  return 'route.continue';
}
