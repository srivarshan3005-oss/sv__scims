import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../../theme/ThemeContext';
import ComplaintMap from './ComplaintMap';
import { en } from '../../i18n/translations';

jest.mock('react-leaflet', () => require('../map/leafletMock').reactLeafletMock());
jest.mock('leaflet', () => require('../map/leafletMock').leafletMock());

beforeAll(() => { window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });
beforeEach(() => { localStorage.clear(); window.__TILE_FAIL__ = false; });

const c = (id, lat, lng, extra = {}) => ({ id, referenceNumber: `SCIMS-${id}`, title: `Pothole ${id}`, status: 'PENDING', priority: 'HIGH', latitude: lat, longitude: lng, locationSource: 'GPS', gpsAccuracy: 12, ...extra });
const view = (props) => render(<ThemeProvider><MemoryRouter><ComplaintMap {...props} /></MemoryRouter></ThemeProvider>);

test('no complaints with a location shows the empty state instead of a made-up place', () => {
  view({ complaints: [{ id: 1, title: 'x', latitude: null, longitude: null }] });
  expect(screen.getByText(en['map.empty.single'])).toBeTruthy();
  expect(screen.queryByTestId('map')).toBeNull();
});

test('complaints at the invalid 0,0 placeholder are not plotted', () => {
  view({ complaints: [c(1, 0, 0)] });
  expect(screen.queryAllByTestId('marker')).toHaveLength(0);
});

test('valid complaints are plotted; far-apart ones stay separate markers', () => {
  view({ complaints: [c(1, 11.0, 76.9), c(2, 12.9, 77.6)], detailPath: (x) => `/admin/complaints/${x.id}` });
  expect(screen.getAllByTestId('marker')).toHaveLength(2);
});

test('nearby complaints collapse into one cluster marker', () => {
  view({ complaints: [c(1, 11.0, 76.9), c(2, 11.00001, 76.90001), c(3, 11.00002, 76.9)] });
  expect(screen.getAllByTestId('marker')).toHaveLength(1);
});

test('error and loading states are announced', () => {
  const { unmount } = view({ complaints: [], error: 'Boom', onRetry: () => {} });
  expect(screen.getByRole('alert').textContent).toContain('Boom');
  unmount();
  view({ complaints: [], loading: true });
  expect(screen.getByRole('status').textContent).toContain(en['map.loading']);
});

test('keyboard-accessible list alternative lists every plotted complaint', () => {
  view({ complaints: [c(1, 11.0, 76.9), c(2, 12.9, 77.6)], detailPath: (x) => `/subadmin/complaints/${x.id}` });
  fireEvent.click(screen.getByText(en['map.showList']));
  expect(screen.getByRole('table')).toBeTruthy();
  expect(screen.getAllByRole('link', { name: /SCIMS-/ })).toHaveLength(2);
});

test('repeated tile failures show a retry banner', () => {
  window.__TILE_FAIL__ = true;
  view({ complaints: [c(1, 11.0, 76.9)] });
  expect(screen.getByText(new RegExp(en['map.tilesFailed']))).toBeTruthy();
});

test('popup shows the location source and reported accuracy, and never a link without permission', () => {
  view({ complaints: [c(1, 11.0, 76.9, { locationSource: 'GPS_ADJUSTED', gpsAccuracy: null })] });
  expect(screen.getAllByText(en['map.source.GPS_ADJUSTED']).length).toBeGreaterThan(0);
  expect(screen.queryByText(en['map.viewDetails'])).toBeNull();   // no detailPath given => no link
});
