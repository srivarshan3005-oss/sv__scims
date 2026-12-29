import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../utils/AuthContext';
import { getErrorMessage } from '../utils/helpers';
import { useI18n } from '../i18n/I18n';

const PORTALS = {
  CITIZEN:   { icon: 'bi-person-circle', title: 'portal.citizen', sub: 'portal.citizen.signin', path: 'citizen', register: '/citizen/register' },
  ADMIN:     { icon: 'bi-shield-lock',   title: 'portal.admin',   sub: 'portal.admin.signin',   path: 'admin',   register: '/admin/enroll' },
  SUB_ADMIN: { icon: 'bi-diagram-3',     title: 'portal.subadmin', sub: 'portal.subadmin.signin', path: 'subadmin', register: '/subadmin/enroll' },
};

export default function LoginPage({ portal = 'CITIZEN' }) {
  const cfg = PORTALS[portal] || PORTALS.CITIZEN;
  const [form, setForm]       = useState({ email: '', password: '' });
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw]   = useState(false);

  const { t } = useI18n();
  const [expired] = useState(() => {
    try { const v = sessionStorage.getItem('scims.sessionExpired'); sessionStorage.removeItem('scims.sessionExpired'); return v === '1'; }
    catch (e) { return false; }
  });
  const { login } = useAuth();
  const { setLang } = useI18n();
  const registeredNow = useLocation().state?.registered;
  const navigate  = useNavigate();
  const location  = useLocation();
  const from = location.state?.from?.pathname || null;

  const handleChange = (e) => {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError(t('auth.fillAll')); return; }
    setLoading(true);
    setError('');
    try {
      try { sessionStorage.setItem('scims.portal', cfg.path); } catch (e2) { /* private mode */ }
      const user = await login(form.email, form.password, portal);
      if (user.preferredLanguage && setLang) setLang(user.preferredLanguage);
      const role = user.role;
      if (from) { navigate(from, { replace: true }); return; }
      const home = role === 'ROLE_ADMIN' ? '/admin/dashboard'
                 : role === 'ROLE_SUB_ADMIN' ? '/subadmin/dashboard'
                 : '/citizen/dashboard';
      navigate(home, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="logo-icon"><i className={`bi ${cfg.icon}`} aria-hidden="true"></i></div>
          <h4>{t(cfg.title)}</h4>
          <p>{t(cfg.sub)}</p>
        </div>

        {registeredNow && !error && <div className="alert alert-success py-2" role="status">{t('auth.registeredOk')}</div>}
        {expired && !error && (
          <div className="alert alert-warning d-flex align-items-center gap-2 mb-3" role="status">
            <i className="bi bi-clock-history" aria-hidden="true"></i><span>{t('auth.sessionExpired')}</span>
          </div>
        )}
        {error && (
          <div className="alert alert-danger d-flex align-items-center gap-2 mb-3" role="alert">
            <i className="bi bi-exclamation-circle-fill"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label className="form-label" htmlFor="login-email">{t('auth.email')}</label>
            <div className="input-group">
              <span className="input-group-text"><i className="bi bi-envelope"></i></span>
              <input
                id="login-email" type="email" name="email" className="form-control"
                placeholder={t('auth.ph.email')} value={form.email}
                onChange={handleChange} autoComplete="email" required />
            </div>
          </div>

          <div className="mb-4">
            <label className="form-label" htmlFor="login-password">{t('auth.password')}</label>
            <div className="input-group">
              <span className="input-group-text"><i className="bi bi-lock"></i></span>
              <input
                id="login-password" type={showPw ? 'text' : 'password'} name="password"
                className="form-control" placeholder="••••••••"
                value={form.password} onChange={handleChange}
                autoComplete="current-password" required />
              <button type="button" className="input-group-text" aria-label={t('auth.showHidePw')}
                onClick={() => setShowPw(p => !p)}>
                <i className={`bi ${showPw ? 'bi-eye-slash' : 'bi-eye'}`}></i>
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary w-100 py-2" disabled={loading}>
            {loading
              ? <><span className="spinner-border spinner-border-sm me-2"></span>{t('auth.signingIn')}</>
              : <><i className="bi bi-box-arrow-in-right me-2"></i>{t('auth.signin')}</>}
          </button>
        </form>

        <p className="text-center mt-3 mb-0" style={{ fontSize: '0.875rem' }}>
          <Link to={`/forgot-password?portal=${portal}`} className="text-decoration-none">{t('auth.forgot')}</Link>
        </p>
        <hr className="my-3" />
        <p className="text-center mb-0" style={{ fontSize: '0.875rem' }} >
          {portal === 'CITIZEN' ? t('auth.noAccount') : t('portal.haveInvite')}{' '}
          <Link to={cfg.register} className="fw-semibold text-decoration-none">
            {portal === 'CITIZEN' ? t('auth.createFree') : t('portal.enrollLink')}
          </Link>
        </p>
        <p className="text-center mt-3 mb-0 small" aria-label={t('portal.switch')}>
          {Object.entries(PORTALS).filter(([k]) => k !== portal).map(([k, v], i) => (
            <span key={k}>{i > 0 && ' · '}<Link to={`/${v.path}/login`} className="text-decoration-none">{t(v.title)}</Link></span>
          ))}
        </p>
        <p className="text-center mt-2 mb-0">
          <Link to="/" className="text-muted text-decoration-none" style={{ fontSize: '0.8rem' }}>
            <i className="bi bi-arrow-left me-1"></i>{t('auth.back')}
          </Link>
        </p>
      </div>
    </div>
  );
}
