import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18n';

/** Shared frame for the public account pages (enroll, forgot/reset password, verify e-mail). */
export default function AuthShell({ icon, title, subtitle, children, backTo = '/login', wide = false }) {
  const { t } = useI18n();
  return (
    <div className="auth-wrapper" style={{ alignItems: 'flex-start', paddingTop: '2rem' }}>
      <div className="auth-card" style={{ maxWidth: wide ? 560 : 440 }}>
        <div className="auth-logo">
          <div className="logo-icon"><i className={`bi ${icon}`} aria-hidden="true"></i></div>
          <h4>{title}</h4>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
        <p className="text-center mt-3 mb-0">
          <Link to={backTo} className="text-muted text-decoration-none" style={{ fontSize: '0.8rem' }}>
            <i className="bi bi-arrow-left me-1" aria-hidden="true"></i>{t('auth.back')}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function Field({ id, label, error, children }) {
  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>{label}</label>
      {children}
      {error && <div className="text-danger small mt-1" role="alert">{error}</div>}
    </div>
  );
}
