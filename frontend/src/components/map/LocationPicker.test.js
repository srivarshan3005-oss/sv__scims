import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from '../../theme/ThemeContext';
import LocationPicker from './LocationPicker';
import { en } from '../../i18n/translations';

jest.mock('react-leaflet', () => require('./leafletMock').reactLeafletMock());
jest.mock('leaflet', () => require('./leafletMock').leafletMock());

beforeAll(() => { window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });
beforeEach(() => { localStorage.clear(); window.isSecureContext = true; delete navigator.geolocation; });

const setup = (value = null) => {
  const onChange = jest.fn();
  render(<ThemeProvider><LocationPicker value={value} onChange={onChange} /></ThemeProvider>);
  return onChange;
};
const geo = (impl) => { Object.defineProperty(navigator, 'geolocation', { value: { watchPosition: impl, clearWatch: jest.fn() }, configurable: true }); };

test('starts with no location and no marker (the map is only a view)', () => {
  setup();
  expect(screen.getByText(en['map.picker.none'])).toBeTruthy();
  expect(screen.queryAllByTestId('marker')).toHaveLength(0);
});

test('permission denied shows a clear message and the manual alternative', () => {
  geo((ok, err) => { err({ code: 1 }); return 1; });
  const onChange = setup();
  fireEvent.click(screen.getByText(en['map.gps.use']));
  expect(screen.getByRole('alert').textContent).toContain(en['map.gps.denied']);
  expect(onChange).not.toHaveBeenCalled();
});

test('a precise GPS reading is returned with accuracy, source and timestamp', () => {
  const ts = Date.now();
  geo((ok) => { ok({ coords: { latitude: 11.0168, longitude: 76.9558, accuracy: 8 }, timestamp: ts }); return 1; });
  const onChange = setup();
  fireEvent.click(screen.getByText(en['map.gps.use']));
  expect(onChange).toHaveBeenCalledTimes(1);
  const v = onChange.mock.calls[0][0];
  expect(v.source).toBe('GPS');
  expect(v.accuracy).toBe(8);
  expect(v.latitude).toBeCloseTo(11.0168, 4);
  expect(new Date(v.capturedAt).getTime()).toBe(ts);
});

test('an invalid GPS fix (0,0) is ignored rather than stored', () => {
  geo((ok) => { ok({ coords: { latitude: 0, longitude: 0, accuracy: 5 }, timestamp: Date.now() }); return 1; });
  const onChange = setup();
  fireEvent.click(screen.getByText(en['map.gps.use']));
  expect(onChange).not.toHaveBeenCalled();
});

test('insecure context explains that GPS needs https', () => {
  window.isSecureContext = false;
  setup();
  fireEvent.click(screen.getByText(en['map.gps.use']));
  expect(screen.getByRole('alert').textContent).toContain(en['map.gps.insecure']);
});

test('typed coordinates are validated: out of range is refused, valid becomes a MANUAL pin', () => {
  const onChange = setup();
  fireEvent.change(screen.getByLabelText(en['map.lat']), { target: { value: '91' } });
  fireEvent.change(screen.getByLabelText(en['map.lng']), { target: { value: '10' } });
  fireEvent.click(screen.getByText(en['map.typed.apply']));
  expect(screen.getByText(en['map.err.latitude'])).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText(en['map.lat']), { target: { value: '11.0168' } });
  fireEvent.change(screen.getByLabelText(en['map.lng']), { target: { value: '76.9558' } });
  fireEvent.click(screen.getByText(en['map.typed.apply']));
  const v = onChange.mock.calls[0][0];
  expect(v.source).toBe('MANUAL');
  expect(v.accuracy).toBeNull();
});

test('0,0 and half-filled coordinates are refused', () => {
  const onChange = setup();
  fireEvent.change(screen.getByLabelText(en['map.lat']), { target: { value: '0' } });
  fireEvent.change(screen.getByLabelText(en['map.lng']), { target: { value: '0' } });
  fireEvent.click(screen.getByText(en['map.typed.apply']));
  expect(screen.getByText(en['map.err.null_island'])).toBeTruthy();
  fireEvent.change(screen.getByLabelText(en['map.lng']), { target: { value: '' } });
  fireEvent.click(screen.getByText(en['map.typed.apply']));
  expect(screen.getByText(en['map.err.missing'])).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
});

test('an existing GPS value is shown with its source, accuracy and the limits note', () => {
  setup({ latitude: 11.0168, longitude: 76.9558, accuracy: 150, source: 'GPS', capturedAt: new Date().toISOString() });
  expect(screen.getByText(en['map.source.GPS'])).toBeTruthy();
  expect(screen.getByText(new RegExp('±150 m'))).toBeTruthy();
  expect(screen.getByText(en['map.gps.limits'])).toBeTruthy();
  expect(screen.getAllByTestId('marker')).toHaveLength(1);
});
