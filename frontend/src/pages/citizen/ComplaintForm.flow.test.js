import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from '../../theme/ThemeContext';
import ComplaintForm from './ComplaintForm';
import { en } from '../../i18n/translations';
import { complaintAPI, categoryAPI, citizenActionAPI, draftAPI } from '../../api';
import { reverseGeocode } from '../../utils/geocode';

jest.mock('react-leaflet', () => require('../../components/map/leafletMock').reactLeafletMock());
jest.mock('leaflet', () => require('../../components/map/leafletMock').leafletMock());
jest.mock('../../components/common/Layout', () => ({ __esModule: true, default: ({ children }) => <div>{children}</div> }));
jest.mock('../../utils/geocode', () => ({ reverseGeocode: jest.fn(), searchPlaces: jest.fn(), fetchRoute: jest.fn() }));
jest.mock('../../api', () => ({
  complaintAPI: { create: jest.fn() },
  categoryAPI: { getActive: jest.fn(), subcategories: jest.fn() },
  citizenActionAPI: { checkDuplicates: jest.fn(), similar: jest.fn() },
  draftAPI: { get: jest.fn(), save: jest.fn(), remove: jest.fn() },
}));

beforeAll(() => { window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });

const readJsonBlob = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(JSON.parse(r.result)); r.readAsText(blob); });

beforeEach(() => {
  localStorage.clear(); window.isSecureContext = true; jest.clearAllMocks();
  categoryAPI.getActive.mockResolvedValue({ data: { data: [{ id: 1, name: 'Road Damage' }] } });
  categoryAPI.subcategories.mockResolvedValue({ data: { data: [{ id: 11, categoryId: 1, name: 'Pothole', active: true }] } });
  Object.values(citizenActionAPI).forEach((f) => f.mockResolvedValue({ data: { data: [] } }));
  draftAPI.get.mockResolvedValue({ data: { data: { payload: '' } } });
  draftAPI.save.mockResolvedValue({ data: {} });
  draftAPI.remove.mockResolvedValue({ data: {} });
  complaintAPI.create.mockResolvedValue({ data: { data: { id: 77 } } });
  reverseGeocode.mockResolvedValue({ available: true, places: [{ displayName: 'Some Road, Town', locality: 'Ward 3', postalCode: '641001', provider: 'nominatim' }] });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
    watchPosition: (ok) => { ok({ coords: { latitude: 11.0168, longitude: 76.9558, accuracy: 9 }, timestamp: Date.now() }); return 1; }, clearWatch: jest.fn() } });
});

test('citizen opens the form, GPS and address arrive automatically, subcategory is chosen, complaint is submitted with the real coordinates', async () => {
  render(<ThemeProvider><MemoryRouter initialEntries={['/citizen/complaints/new']}>
    <Routes><Route path="/citizen/complaints/new" element={<ComplaintForm />} /><Route path="/citizen/complaints/:id" element={<div>TRACKING PAGE</div>} /></Routes>
  </MemoryRouter></ThemeProvider>);

  // 1-6: no click needed, marker + coordinates + accuracy + address appear on their own
  await screen.findByTestId('location-source');
  expect(screen.getByTestId('location-source').textContent).toBe(en['map.source.GPS']);
  await waitFor(() => expect(screen.getByTestId('resolved-address').textContent).toContain('Some Road, Town'));

  fireEvent.change(await screen.findByLabelText(new RegExp(en['cf.f.title'])), { target: { value: 'Deep pothole near school' } });
  fireEvent.change(screen.getByLabelText(new RegExp(en['cf.f.description'])), { target: { value: 'A very deep pothole that damages vehicles every day.' } });
  const cat = screen.getByLabelText(new RegExp(en['cf.f.category']));
  await waitFor(() => expect(cat.querySelectorAll('option').length).toBeGreaterThan(1));
  fireEvent.change(cat, { target: { value: '1' } });
  fireEvent.change(await screen.findByLabelText(en['sub.field']), { target: { value: '11' } });

  fireEvent.click(screen.getByRole('button', { name: new RegExp(en['cf.submit']) }));
  await waitFor(() => expect(complaintAPI.create).toHaveBeenCalledTimes(1));
  const payload = await readJsonBlob(complaintAPI.create.mock.calls[0][0].get('complaint'));
  expect(payload).toMatchObject({ categoryId: 1, subcategoryId: 11, latitude: 11.0168, longitude: 76.9558, gpsAccuracy: 9, locationSource: 'GPS',
    locality: 'Ward 3', postalCode: '641001', geocodeProvider: 'nominatim' });
  expect(payload.locationCapturedAt).toBeTruthy();
  await screen.findByText('TRACKING PAGE');
});

const rx = (k) => new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

test('GPS refused: the complaint is NOT given an invented location', async () => {
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { watchPosition: (ok, err) => { err({ code: 1 }); return 1; }, clearWatch: jest.fn() } });
  render(<ThemeProvider><MemoryRouter><ComplaintForm /></MemoryRouter></ThemeProvider>);
  await waitFor(() => expect(screen.getAllByRole('alert').some((a) => a.textContent.includes(en['map.gps.denied']))).toBe(true));
  expect(screen.queryByTestId('location-source')).toBeNull();
  fireEvent.change(await screen.findByLabelText(new RegExp(en['cf.f.title'])), { target: { value: 'Broken streetlight outside' } });
  fireEvent.change(screen.getByLabelText(new RegExp(en['cf.f.description'])), { target: { value: 'The light has been off for a week now, very dark.' } });
  fireEvent.change(screen.getByLabelText(rx(en['cf.f.location'])), { target: { value: 'Main Street, near the bus stop' } });
  const cat = screen.getByLabelText(new RegExp(en['cf.f.category']));
  await waitFor(() => expect(cat.querySelectorAll('option').length).toBeGreaterThan(1));
  fireEvent.change(cat, { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: new RegExp(en['cf.submit']) }));
  await waitFor(() => expect(complaintAPI.create).toHaveBeenCalled());
  const payload = await readJsonBlob(complaintAPI.create.mock.calls[0][0].get('complaint'));
  expect(payload.latitude).toBeNull(); expect(payload.longitude).toBeNull(); expect(payload.locationSource).toBeNull(); expect(payload.gpsAccuracy).toBeNull();
  expect(payload.location).toBe('Main Street, near the bus stop');
});

test('pressing Enter or clicking Search in the address box searches but never submits the complaint', async () => {
  const { searchPlaces } = require('../../utils/geocode');
  searchPlaces.mockResolvedValue({ available: true, places: [] });
  render(<ThemeProvider><MemoryRouter><ComplaintForm /></MemoryRouter></ThemeProvider>);
  const box = await screen.findByLabelText(en['map.search.label']);
  fireEvent.change(box, { target: { value: 'town hall' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  await waitFor(() => expect(searchPlaces).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByText(en['map.search.go']));
  await waitFor(() => expect(searchPlaces).toHaveBeenCalledTimes(2));
  expect(complaintAPI.create).not.toHaveBeenCalled();
});
