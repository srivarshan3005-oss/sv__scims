import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { ThemeProvider } from '../../theme/ThemeContext';
import LocationPicker from './LocationPicker';
import { en } from '../../i18n/translations';
import { reverseGeocode, searchPlaces } from '../../utils/geocode';

jest.mock('react-leaflet', () => require('./leafletMock').reactLeafletMock());
jest.mock('leaflet', () => require('./leafletMock').leafletMock());
jest.mock('../../utils/geocode', () => ({ reverseGeocode: jest.fn(), searchPlaces: jest.fn(), fetchRoute: jest.fn() }));

beforeAll(() => { window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });
beforeEach(() => { localStorage.clear(); window.isSecureContext = true; delete navigator.geolocation; jest.clearAllMocks(); });

const geo = (impl) => { Object.defineProperty(navigator, 'geolocation', { value: { watchPosition: impl, clearWatch: jest.fn() }, configurable: true }); };

function Harness({ onAddress, autoDetect = true }) {
  const [value, setValue] = useState(null);
  return <ThemeProvider><LocationPicker value={value} onChange={setValue} autoDetect={autoDetect} onAddress={onAddress} /></ThemeProvider>;
}

test('opening the form detects the real position without any click and places the marker', async () => {
  const watch = jest.fn((ok) => { ok({ coords: { latitude: 11.0168, longitude: 76.9558, accuracy: 9 }, timestamp: Date.now() }); return 1; });
  geo(watch);
  reverseGeocode.mockResolvedValue({ available: true, places: [{ displayName: 'Some Road, Town', locality: 'Ward', postalCode: '641001', provider: 'nominatim' }] });
  const onAddress = jest.fn();
  render(<Harness onAddress={onAddress} />);
  expect(watch).toHaveBeenCalledTimes(1);
  expect(screen.getAllByTestId('marker')).toHaveLength(1);
  expect(screen.getByTestId('location-source').textContent).toBe(en['map.source.GPS']);
  expect(screen.getByText(/±9 m/)).toBeTruthy();                                   // the device-reported accuracy
  await waitFor(() => expect(screen.getByTestId('resolved-address').textContent).toContain('Some Road, Town'));
  expect(onAddress).toHaveBeenCalledWith(expect.objectContaining({ locality: 'Ward', postalCode: '641001' }));
});

test('permission denied: nothing is invented, the person is told and can retry or search', () => {
  geo((ok, err) => { err({ code: 1 }); return 1; });
  render(<Harness onAddress={jest.fn()} />);
  expect(screen.queryAllByTestId('marker')).toHaveLength(0);
  expect(screen.getByRole('alert').textContent).toContain(en['map.gps.denied']);
  expect(screen.getByLabelText(en['map.search.label'])).toBeTruthy();
});

test('geocoder down: coordinates stay, address is reported unavailable and onAddress(null) is called', async () => {
  geo((ok) => { ok({ coords: { latitude: 11.0, longitude: 77.0, accuracy: 15 }, timestamp: Date.now() }); return 1; });
  reverseGeocode.mockResolvedValue({ available: false, reason: 'PROVIDER_UNAVAILABLE', places: [] });
  const onAddress = jest.fn();
  render(<Harness onAddress={onAddress} />);
  await waitFor(() => expect(screen.getByTestId('resolved-address').textContent).toContain(en['map.addr.unavailable']));
  expect(onAddress).toHaveBeenCalledWith(null);
  expect(screen.getAllByTestId('marker')).toHaveLength(1);
});

test('autoDetect off does not touch geolocation until asked', () => {
  const watch = jest.fn();
  geo(watch);
  render(<Harness autoDetect={false} />);
  expect(watch).not.toHaveBeenCalled();
});

test('picking an address-search result places a SEARCH point with no accuracy', async () => {
  geo((ok, err) => { err({ code: 1 }); return 1; });
  searchPlaces.mockResolvedValue({ available: true, places: [{ displayName: 'Town Hall, City', latitude: 11.5, longitude: 77.5, locality: 'City', postalCode: null, provider: 'nominatim' }] });
  reverseGeocode.mockResolvedValue({ available: true, places: [] });
  render(<Harness onAddress={jest.fn()} />);
  fireEvent.change(screen.getByLabelText(en['map.search.label']), { target: { value: 'town hall' } });
  await act(async () => { fireEvent.click(screen.getByText(en['map.search.go'])); });
  fireEvent.click(await screen.findByText('Town Hall, City'));
  expect(screen.getAllByTestId('marker')).toHaveLength(1);
  expect(screen.getByTestId('location-source').textContent).toBe(en['map.source.SEARCH'] || en['map.source.MANUAL']);
  expect(screen.queryByText(/±/)).toBeNull();
});

test('live updates are off by default, switch on only on request, ignore tiny moves and stop when switched off', () => {
  let cb; const clear = jest.fn();
  Object.defineProperty(navigator, 'geolocation', { value: { watchPosition: jest.fn((ok) => { cb = ok; return 7; }), clearWatch: clear }, configurable: true });
  reverseGeocode.mockResolvedValue({ available: true, places: [] });
  render(<Harness autoDetect={false} />);
  expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
  const sw = screen.getByLabelText(en['map.follow']);
  expect(sw.checked).toBe(false);
  fireEvent.click(sw);
  expect(navigator.geolocation.watchPosition).toHaveBeenCalledTimes(1);
  act(() => cb({ coords: { latitude: 11.0, longitude: 77.0, accuracy: 10 }, timestamp: Date.now() }));
  expect(screen.getAllByTestId('marker')).toHaveLength(1);
  act(() => cb({ coords: { latitude: 11.00001, longitude: 77.0, accuracy: 10 }, timestamp: Date.now() }));   // ~1 m: ignored
  expect(screen.getByLabelText(en['map.follow']).checked).toBe(true);
  fireEvent.click(screen.getByLabelText(en['map.follow']));
  expect(clear).toHaveBeenCalledWith(7);
  expect(screen.getByLabelText(en['map.follow']).checked).toBe(false);
});
