import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { publicAPI } from '../api';
import { getErrorMessage } from '../utils/helpers';
import { useI18n } from '../i18n/I18n';

const ComplaintMap = lazy(() => import('../components/common/ComplaintMap'));

/** Public, privacy-safe area summary: counts per ~1 km cell, small cells hidden, no individual complaint details. */
export default function PublicAreaSummary() {
  const { t, lang, setLang } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true); setError('');
    publicAPI.areaSummary().then(r => setData(r.data.data)).catch(e => setError(getErrorMessage(e, t))).finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const areas = data ? data.cells.map(c => ({ latitude: c.latitude, longitude: c.longitude, total: c.total, open: c.open, resolved: c.resolved })) : [];
  const totals = areas.reduce((a, c) => ({ total: a.total + c.total, open: a.open + c.open, resolved: a.resolved + c.resolved }), { total: 0, open: 0, resolved: 0 });

  return (
    <div className="container py-4">
      <header className="d-flex justify-content-between align-items-center mb-3">
        <Link to="/" className="fw-bold text-decoration-none"><i className="bi bi-building me-1" aria-hidden="true"></i>SCIMS</Link>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}>{lang === 'en' ? 'தமிழ்' : 'English'}</button>
      </header>
      <main id="main-content">
        <h1 className="h3">{t('pub.title')}</h1>
        <p className="text-muted">{t('pub.intro', { days: data ? data.windowDays : 90 })}</p>
        <div className="card mb-3">
          <div className="card-body p-0">
            <Suspense fallback={<div className="p-3" role="status">{t('map.loading')}</div>}>
              <ComplaintMap areas={areas} height="480px" zoom={13} loading={loading} error={error} onRetry={load} emptyKey="pub.empty" allowFullscreen />
            </Suspense>
          </div>
        </div>
        {data && areas.length > 0 && (
          <div className="row g-3 mb-3">
            <div className="col-4"><div className="stat-card"><div className="stat-value">{totals.total}</div><div className="stat-label">{t('pub.total')}</div></div></div>
            <div className="col-4"><div className="stat-card"><div className="stat-value">{totals.open}</div><div className="stat-label">{t('pub.open')}</div></div></div>
            <div className="col-4"><div className="stat-card"><div className="stat-value">{totals.resolved}</div><div className="stat-label">{t('pub.resolved')}</div></div></div>
          </div>
        )}
        <div className="alert alert-secondary small" role="note">
          <i className="bi bi-shield-check me-1" aria-hidden="true"></i>{t('pub.privacy', { k: data ? data.minCount : 5 })}
        </div>
      </main>
    </div>
  );
}
