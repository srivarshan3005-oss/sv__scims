import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../utils/AuthContext';
import { homeRouteFor } from '../components/auth/PrivateRoute';
import { useI18n } from '../i18n/I18n';

export default function NotFoundPage() {
  const { t } = useI18n();
  const auth = useAuth();
  const dashboardLink = !auth.user ? '/login' : homeRouteFor(auth);

  return (
    <div className="d-flex flex-column align-items-center justify-content-center min-vh-100 text-center px-3"
      style={{ background: 'linear-gradient(135deg,#1e293b,#2563eb)' }}>
      <div style={{ color: '#60a5fa', fontSize: '6rem', fontWeight: 800, lineHeight: 1 }}>404</div>
      <h2 className="text-white fw-bold mt-2 mb-3">{t('l.page-not-found')}</h2>
      <p className="text-white-50 mb-4">{t('l.the-page-you-re-looking-for-doesn-t-exist-or-has')}</p>
      <Link to={dashboardLink} className="btn btn-light px-4">
        <i className="bi bi-house me-2"></i>{t('l.go-to-dashboard')}
      </Link>
    </div>
  );
}
