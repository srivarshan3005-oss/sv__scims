import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { passwordError } from '../../utils/passwordCheck';
import { useI18n } from '../../i18n/I18n';
import AuthShell, { Field } from './AuthShell';

const PORTAL = {
  ADMIN: { path: 'admin', role: 'ROLE_ADMIN', icon: 'bi-shield-lock', title: 'portal.admin.enroll' },
  SUB_ADMIN: { path: 'subadmin', role: 'ROLE_SUB_ADMIN', icon: 'bi-diagram-3', title: 'portal.subadmin.enroll' },
};

/**
 * Enrollment for Admin and Sub Admin. There is no approval queue and no public role choice:
 * the invitation (created by a Super Admin) fixes the role and department on the server, and the only other way in
 * is the one-time first-Admin setup token that the server prints once while no Admin exists.
 */
export default function EnrollPage({ portal = 'SUB_ADMIN' }) {
  const cfg = PORTAL[portal];
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [info, setInfo] = useState(null);                 // verified invitation details
  const [bootstrap, setBootstrap] = useState(false);      // first-Admin setup mode
  const [bootstrapAvailable, setBootstrapAvailable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '', phone: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (portal !== 'ADMIN') return;
    authAPI.bootstrapStatus().then((r) => setBootstrapAvailable(!!r.data.data?.available)).catch(() => {});
  }, [portal]);

  const check = async (value = token) => {
    setApiError(''); setChecking(true);
    try {
      const r = await authAPI.checkInvitation(value.trim());
      const d = r.data.data;
      if (d.role !== cfg.role) { setInfo(null); setApiError(t('enroll.wrongType')); return; }
      setInfo(d);
      if (d.invitedEmail) setForm((f) => ({ ...f, email: d.invitedEmail }));
    } catch (e) { setInfo(null); setApiError(getErrorMessage(e, t)); }
    finally { setChecking(false); }
  };

  // Check the invitation from the link once, when the page opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (params.get('token')) check(params.get('token')); }, []);

  const change = (e) => { setForm((f) => ({ ...f, [e.target.name]: e.target.value })); setErrors((x) => ({ ...x, [e.target.name]: '' })); setApiError(''); };

  const validate = () => {
    const er = {};
    if (form.fullName.trim().length < 2) er.fullName = t('v.min2');
    if (!/\S+@\S+\.\S+/.test(form.email)) er.email = t('v.emailBad');
    const pw = passwordError(form.password, form.email, t); if (pw) er.password = pw;
    if (form.password !== form.confirm) er.confirm = t('v.pwMismatch');
    if (form.phone && !/^[0-9]{10}$/.test(form.phone)) er.phone = t('v.phoneBad');
    return er;
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = validate();
    if (Object.keys(er).length) { setErrors(er); return; }
    setBusy(true); setApiError('');
    try {
      const body = { token: token.trim(), fullName: form.fullName, email: form.email, password: form.password, phone: form.phone };
      if (bootstrap) await authAPI.bootstrapAdmin(body);
      else await authAPI.enroll({ ...body, portal });
      navigate(`/${cfg.path}/login`, { state: { registered: true } });
    } catch (err) { setApiError(getErrorMessage(err, t)); }
    finally { setBusy(false); }
  };

  const ready = bootstrap ? token.trim().length > 0 : !!info;
  return (
    <AuthShell icon={cfg.icon} title={t(cfg.title)} subtitle={t('enroll.sub')} backTo={`/${cfg.path}/login`} wide>
      {apiError && <div className="alert alert-danger py-2" role="alert">{apiError}</div>}

      {portal === 'ADMIN' && bootstrapAvailable && (
        <div className="form-check form-switch mb-3">
          <input className="form-check-input" type="checkbox" id="enroll-bootstrap" checked={bootstrap}
            onChange={(e) => { setBootstrap(e.target.checked); setInfo(null); setApiError(''); }} />
          <label className="form-check-label" htmlFor="enroll-bootstrap">{t('enroll.bootstrap')}</label>
          <div className="small text-muted">{t('enroll.bootstrapHelp')}</div>
        </div>
      )}

      {!ready && (
        <div>
          <Field id="enroll-token" label={bootstrap ? t('enroll.bootstrapToken') : t('enroll.token')}>
            <input id="enroll-token" className="form-control" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" spellCheck={false} />
          </Field>
          {!bootstrap && (
            <button type="button" className="btn btn-primary w-100" disabled={!token.trim() || checking} onClick={() => check()}>
              {checking ? t('common.loading') : t('enroll.check')}
            </button>
          )}
          {!bootstrap && <p className="small text-muted mt-3 mb-0">{t('enroll.noToken')}</p>}
        </div>
      )}

      {ready && (
        <form onSubmit={submit} noValidate>
          {info && (
            <div className="alert alert-info py-2 small" role="status">
              {t('enroll.as', { role: t(portal === 'ADMIN' ? 'portal.admin' : 'portal.subadmin') })}
              {info.departmentName ? ` · ${info.departmentName}` : ''}
            </div>
          )}
          {bootstrap && (
            <div className="mb-3">
              <label className="form-label" htmlFor="enroll-token2">{t('enroll.bootstrapToken')}</label>
              <input id="enroll-token2" className="form-control" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" spellCheck={false} />
            </div>
          )}
          <Field id="en-name" label={t('auth.fullName')} error={errors.fullName}>
            <input id="en-name" name="fullName" className={`form-control ${errors.fullName ? 'is-invalid' : ''}`} value={form.fullName} onChange={change} autoComplete="name" />
          </Field>
          <Field id="en-email" label={t('auth.email')} error={errors.email}>
            <input id="en-email" name="email" type="email" className={`form-control ${errors.email ? 'is-invalid' : ''}`} value={form.email} onChange={change}
              readOnly={!!(info && info.invitedEmail)} autoComplete="email" />
          </Field>
          <Field id="en-pw" label={t('auth.password')} error={errors.password}>
            <input id="en-pw" name="password" type="password" className={`form-control ${errors.password ? 'is-invalid' : ''}`} value={form.password} onChange={change} autoComplete="new-password" />
            <div className="form-text">{t('v.pwPlaceholder')}</div>
          </Field>
          <Field id="en-pw2" label={t('auth.confirm')} error={errors.confirm}>
            <input id="en-pw2" name="confirm" type="password" className={`form-control ${errors.confirm ? 'is-invalid' : ''}`} value={form.confirm} onChange={change} autoComplete="new-password" />
          </Field>
          <Field id="en-phone" label={t('auth.phone')} error={errors.phone}>
            <input id="en-phone" name="phone" type="tel" className={`form-control ${errors.phone ? 'is-invalid' : ''}`} value={form.phone} onChange={change} autoComplete="tel" />
          </Field>
          <button type="submit" className="btn btn-primary w-100 py-2" disabled={busy}>{busy ? t('auth.registering') : t('enroll.submit')}</button>
        </form>
      )}
    </AuthShell>
  );
}
