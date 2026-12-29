import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StatusReportPage from './StatusReportPage';
import { en } from '../i18n/translations';
import { adminComplaintAPI, departmentAPI, downloadBlob } from '../api';

jest.mock('../components/common/Layout', () => ({ __esModule: true, default: ({ children, title }) => <div><h1>{title}</h1>{children}</div> }));
jest.mock('../utils/AuthContext', () => ({ useAuth: () => ({ user: { role: 'ROLE_ADMIN' }, isAdmin: true, isSubAdmin: false, isCitizen: false }) }));
jest.mock('../i18n/I18n', () => { const { en: e } = require('../i18n/translations'); const t = (k) => e[k] || k; return { useI18n: () => ({ t, lang: 'en' }) }; });
jest.mock('../api', () => ({
  adminComplaintAPI: { getAll: jest.fn() }, subAdminComplaintAPI: { getAll: jest.fn() },
  departmentAPI: { getActive: jest.fn() },
  downloadBlob: jest.fn(),
}));

const row = { id: 5, referenceNumber: 'SCIMS-000005', title: 'Pothole', categoryName: 'Road Damage', departmentName: 'Roads', priority: 'HIGH', status: 'PENDING', locality: 'Ward 3', createdAt: '2026-12-01T10:00:00' };
const page = (rows, extra = {}) => ({ data: { data: { content: rows, totalElements: rows.length, totalPages: 1, last: true, pageNumber: 0, pageSize: 20, ...extra } } });
const show = (kind) => render(<MemoryRouter><StatusReportPage kind={kind} /></MemoryRouter>);

beforeEach(() => { jest.clearAllMocks(); departmentAPI.getActive.mockResolvedValue({ data: { data: [{ id: 1, name: 'Roads' }] } }); });

test('pending report asks the backend for PENDING complaints of the chosen range and shows the rows', async () => {
  adminComplaintAPI.getAll.mockResolvedValue(page([row]));
  show('pending');
  await screen.findByText('Pothole');
  const params = adminComplaintAPI.getAll.mock.calls[0][0];
  expect(params.status).toBe('PENDING'); expect(params.page).toBe(0); expect(params.from).toMatch(/^\d{4}-\d\d-\d\d$/);
  expect(screen.getByText('SCIMS-000005').closest('a').getAttribute('href')).toBe('/admin/complaints/5');
  expect(screen.getByRole('status').textContent).toContain('1');
});

test('resolved report offers RESOLVED and CLOSED only', async () => {
  adminComplaintAPI.getAll.mockResolvedValue(page([]));
  show('resolved');
  await screen.findByText(en['rep.noData']);
  const opts = Array.from(screen.getByLabelText(en['sr.status']).querySelectorAll('option')).map((o) => o.value);
  expect(opts).toEqual(['RESOLVED', 'CLOSED']);
  expect(adminComplaintAPI.getAll.mock.calls[0][0].status).toBe('RESOLVED');
});

test('CSV export fetches every page and downloads a CSV with the rows', async () => {
  adminComplaintAPI.getAll
    .mockResolvedValueOnce(page([row]))                                 // on-screen page
    .mockResolvedValueOnce(page([row, { ...row, id: 6, referenceNumber: 'SCIMS-000006', title: '=cmd' }]));   // export
  show('pending');
  await screen.findByText('Pothole');
  fireEvent.click(screen.getByText(en['rep.csv']));
  await waitFor(() => expect(downloadBlob).toHaveBeenCalled());
  const [blob, name] = downloadBlob.mock.calls[0];
  expect(name).toMatch(/^scims-pending-.*\.csv$/);
  const text = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsText(blob); });
  expect(text).toContain('SCIMS-000006');
  expect(text).toContain("'=cmd");      // formula neutralised
});
