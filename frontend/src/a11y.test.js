import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import { ThemeProvider } from './theme/ThemeContext';
import PortalChooser from './pages/auth/PortalChooser';
import EnrollPage from './pages/auth/EnrollPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import { authAPI } from './api';

expect.extend(toHaveNoViolations);
jest.mock('./api', () => ({ authAPI: { checkInvitation: jest.fn(), enroll: jest.fn(), bootstrapStatus: jest.fn(), bootstrapAdmin: jest.fn(), forgotPassword: jest.fn(), resetPassword: jest.fn() } }));
beforeAll(() => { window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });
beforeEach(() => { authAPI.bootstrapStatus.mockResolvedValue({ data: { data: { available: true } } });
  authAPI.checkInvitation.mockResolvedValue({ data: { data: { role: 'ROLE_SUB_ADMIN', departmentName: 'Roads Department', invitedEmail: 'a@b.co' } } }); });

const view = (ui, url = '/') => render(<ThemeProvider><MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter></ThemeProvider>);
const run = async (ui, url) => { const { container, findByRole } = view(ui, url); await new Promise((r) => setTimeout(r, 50)); return axe(container, { rules: { 'color-contrast': { enabled: false } } }); };

test('portal chooser has no automatically detectable accessibility violations', async () => { expect(await run(<PortalChooser />)).toHaveNoViolations(); });
test('forgot password form', async () => { expect(await run(<ForgotPasswordPage portal="CITIZEN" />)).toHaveNoViolations(); });
test('reset password form', async () => { expect(await run(<ResetPasswordPage />, '/reset-password?token=x')).toHaveNoViolations(); });
test('Sub Admin enrollment form', async () => {
  expect(await run(<Routes><Route path="/subadmin/enroll" element={<EnrollPage portal="SUB_ADMIN" />} /></Routes>, '/subadmin/enroll?token=abc')).toHaveNoViolations();
});
test('first Admin setup form', async () => {
  expect(await run(<Routes><Route path="/admin/enroll" element={<EnrollPage portal="ADMIN" />} /></Routes>, '/admin/enroll')).toHaveNoViolations();
});
