import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from '../../theme/ThemeContext';
import EnrollPage from './EnrollPage';
import ForgotPasswordPage from './ForgotPasswordPage';
import ResetPasswordPage from './ResetPasswordPage';
import PortalChooser from './PortalChooser';
import { en } from '../../i18n/translations';
import { authAPI } from '../../api';

jest.mock('../../api', () => ({ authAPI: {
  checkInvitation: jest.fn(), enroll: jest.fn(), bootstrapStatus: jest.fn(), bootstrapAdmin: jest.fn(),
  forgotPassword: jest.fn(), resetPassword: jest.fn(),
} }));

beforeAll(() => { window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });
beforeEach(() => { localStorage.clear(); jest.clearAllMocks(); authAPI.bootstrapStatus.mockResolvedValue({ data: { data: { available: false } } }); });

const wrap = (ui, url = '/') => render(<ThemeProvider><MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter></ThemeProvider>);
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test('the chooser shows three separate doors and no role selector', () => {
  wrap(<PortalChooser />);
  expect(screen.getAllByText(en['auth.signin'])).toHaveLength(3);
  expect(screen.queryByRole('combobox')).toBeNull();
});

test('a valid Sub Admin invitation shows the department and enrolls without sending any role', async () => {
  authAPI.checkInvitation.mockResolvedValue({ data: { data: { role: 'ROLE_SUB_ADMIN', departmentName: 'Roads Department', invitedEmail: 'staff@example.com' } } });
  authAPI.enroll.mockResolvedValue({ data: {} });
  wrap(<Routes><Route path="/subadmin/enroll" element={<EnrollPage portal="SUB_ADMIN" />} /><Route path="/subadmin/login" element={<div>LOGIN</div>} /></Routes>, '/subadmin/enroll?token=abc');
  await screen.findByText(/Roads Department/);
  expect(screen.getByLabelText(en['auth.email']).value).toBe('staff@example.com');
  expect(screen.getByLabelText(en['auth.email']).readOnly).toBe(true);
  type(en['auth.fullName'], 'Staff Member');
  type(en['auth.password'], 'Str0ng!Passw0rd');
  type(en['auth.confirm'], 'Str0ng!Passw0rd');
  fireEvent.click(screen.getByText(en['enroll.submit']));
  await waitFor(() => expect(authAPI.enroll).toHaveBeenCalled());
  const body = authAPI.enroll.mock.calls[0][0];
  expect(body.token).toBe('abc');
  expect(body.portal).toBe('SUB_ADMIN');
  expect(body).not.toHaveProperty('role');
  expect(body).not.toHaveProperty('departmentId');
  await screen.findByText('LOGIN');
});

test('an Admin invitation opened on the Sub Admin page is refused', async () => {
  authAPI.checkInvitation.mockResolvedValue({ data: { data: { role: 'ROLE_ADMIN', departmentName: null, invitedEmail: null } } });
  wrap(<EnrollPage portal="SUB_ADMIN" />, '/subadmin/enroll?token=zzz');
  await screen.findByText(en['enroll.wrongType']);
  expect(screen.queryByText(en['enroll.submit'])).toBeNull();
});

test('without a token no registration form is offered', () => {
  wrap(<EnrollPage portal="ADMIN" />, '/admin/enroll');
  expect(screen.queryByText(en['enroll.submit'])).toBeNull();
  expect(screen.getByText(en['enroll.check'])).toBeTruthy();
});

test('first-Admin setup is offered only while the server says it is available', async () => {
  wrap(<EnrollPage portal="ADMIN" />, '/admin/enroll');
  await waitFor(() => expect(authAPI.bootstrapStatus).toHaveBeenCalled());
  expect(screen.queryByLabelText(en['enroll.bootstrap'])).toBeNull();
});

test('first-Admin setup posts to the bootstrap endpoint', async () => {
  authAPI.bootstrapStatus.mockResolvedValue({ data: { data: { available: true } } });
  authAPI.bootstrapAdmin.mockResolvedValue({ data: {} });
  wrap(<Routes><Route path="/admin/enroll" element={<EnrollPage portal="ADMIN" />} /><Route path="/admin/login" element={<div>LOGIN</div>} /></Routes>, '/admin/enroll');
  fireEvent.click(await screen.findByLabelText(en['enroll.bootstrap']));
  type(en['enroll.bootstrapToken'], 'setup-token');
  type(en['auth.fullName'], 'First Admin');
  type(en['auth.email'], 'first@example.com');
  type(en['auth.password'], 'Str0ng!Passw0rd');
  type(en['auth.confirm'], 'Str0ng!Passw0rd');
  fireEvent.click(screen.getByText(en['enroll.submit']));
  await waitFor(() => expect(authAPI.bootstrapAdmin).toHaveBeenCalled());
  expect(authAPI.bootstrapAdmin.mock.calls[0][0].token).toBe('setup-token');
  expect(authAPI.enroll).not.toHaveBeenCalled();
});

test('a weak password is rejected before any request is made', async () => {
  authAPI.checkInvitation.mockResolvedValue({ data: { data: { role: 'ROLE_SUB_ADMIN', departmentName: 'Water', invitedEmail: null } } });
  wrap(<EnrollPage portal="SUB_ADMIN" />, '/subadmin/enroll?token=t');
  await screen.findByText(/Water/);
  type(en['auth.fullName'], 'Staff Member'); type(en['auth.email'], 'a@b.co');
  type(en['auth.password'], 'short'); type(en['auth.confirm'], 'short');
  fireEvent.click(screen.getByText(en['enroll.submit']));
  await screen.findByText(en['v.pwShort']);
  expect(authAPI.enroll).not.toHaveBeenCalled();
});

test('forgot password gives the same neutral answer and never reveals whether the account exists', async () => {
  authAPI.forgotPassword.mockResolvedValue({ data: {} });
  wrap(<ForgotPasswordPage />, '/forgot-password');
  type(en['auth.email'], 'nobody@example.com');
  fireEvent.click(screen.getByText(en['forgot.send']));
  await screen.findByText(en['forgot.sent']);
});

test('reset needs a token, matching passwords and calls the API with the token', async () => {
  authAPI.resetPassword.mockResolvedValue({ data: {} });
  wrap(<ResetPasswordPage />, '/reset-password?token=tok123');
  type(en['account.newPassword'], 'Str0ng!Passw0rd'); type(en['auth.confirm'], 'Different!Passw0rd');
  fireEvent.click(screen.getByText(en['reset.submit']));
  await screen.findByText(en['v.pwMismatch']);
  expect(authAPI.resetPassword).not.toHaveBeenCalled();
  type(en['auth.confirm'], 'Str0ng!Passw0rd');
  fireEvent.click(screen.getByText(en['reset.submit']));
  await screen.findByText(en['reset.done']);
  expect(authAPI.resetPassword).toHaveBeenCalledWith('tok123', 'Str0ng!Passw0rd');
});

test('reset without a token shows an error and no form', () => {
  wrap(<ResetPasswordPage />, '/reset-password');
  expect(screen.getByText(en['reset.noToken'])).toBeTruthy();
  expect(screen.queryByText(en['reset.submit'])).toBeNull();
});
