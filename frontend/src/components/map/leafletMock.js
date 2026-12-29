// Test double for react-leaflet / leaflet so map components can be exercised in jsdom (no real map, no network).
const React = require('react');

module.exports.reactLeafletMock = () => ({
  MapContainer: React.forwardRef(({ children }, ref) => {
    React.useEffect(() => { if (typeof ref === 'function') ref({ invalidateSize() {}, getZoom: () => 12, getMaxZoom: () => 19, fitBounds() {}, setView() {} }); }, [ref]);
    return React.createElement('div', { 'data-testid': 'map' }, children);
  }),
  TileLayer: React.forwardRef((props, ref) => {
    React.useEffect(() => {
      if (props.eventHandlers && window.__TILE_FAIL__) for (let i = 0; i < 4; i += 1) props.eventHandlers.tileerror();
      if (typeof ref === 'function') ref({ redraw() {} });
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
  }),
  Marker: (p) => React.createElement('div', { 'data-testid': 'marker', 'data-lat': p.position[0], 'data-lng': p.position[1], title: p.title }, p.children),
  Popup: (p) => React.createElement('div', null, p.children),
  Tooltip: (p) => React.createElement('div', null, p.children),
  Polyline: (p) => React.createElement('div', { 'data-testid': 'polyline', 'data-points': p.positions.length }),
  Circle: () => React.createElement('div', { 'data-testid': 'circle' }),
  useMap: () => ({ setView() {}, fitBounds() {}, getZoom: () => 12, getMaxZoom: () => 19 }),
  useMapEvents: () => null,
});
module.exports.leafletMock = () => ({ __esModule: true, default: { divIcon: () => ({}) }, divIcon: () => ({}) });
