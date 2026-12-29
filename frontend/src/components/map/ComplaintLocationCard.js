import React, { lazy, Suspense, useState } from 'react';
import { useI18n } from '../../i18n/I18n';
import { formatDate } from '../../utils/helpers';
import { accuracyBand, formatCoordinates, hasLocation, osmLink } from '../../utils/geo';

const ComplaintMap = lazy(() => import('../common/ComplaintMap'));
const DirectionsPanel = lazy(() => import('./DirectionsPanel'));

/**
 * Location panel for a single complaint (citizen tracking, Super Admin and Sub Admin detail pages).
 * Always states where the position came from and how precise it is; never shows a placeholder location.
 */
export default function ComplaintLocationCard({ complaint, showEmpty = false }) {
  const { t } = useI18n();
  const has = hasLocation(complaint);
  const [route, setRoute] = useState(null);
  const [origin, setOrigin] = useState(null);
  if (!has && !showEmpty) return null;
  const band = accuracyBand(complaint.gpsAccuracy);
  return (
    <div className="card mb-4">
      <div className="card-header">
        <i className="bi bi-geo-alt text-primary me-2" aria-hidden="true"></i>{t('ct.mapTitle')}
      </div>
      {!has ? (
        <div className="card-body text-muted small">{t('ct.noLocation')}</div>
      ) : (
        <div className="card-body p-0" style={{ borderRadius: '0 0 0.5rem 0.5rem', overflow: 'hidden' }}>
          <Suspense fallback={<div className="p-3 text-muted small" role="status">{t('map.loading')}</div>}>
            <ComplaintMap complaints={[complaint]} height="280px" zoom={17} route={route} origin={origin} />
          </Suspense>
          <div className="px-3 py-2 border-top small">
            <div>
              <span className={`badge ${complaint.locationSource === 'GPS' ? 'bg-success' : 'bg-secondary'} me-2`}>
                {t(complaint.locationSource ? `map.source.${complaint.locationSource}` : 'map.source.UNKNOWN')}
              </span>
              {complaint.locationSource === 'GPS' && complaint.gpsAccuracy != null && (
                <span className="text-muted">±{Math.round(complaint.gpsAccuracy)} m ({t(`map.band.${band}`)})</span>
              )}
            </div>
            {complaint.locationCapturedAt && <div className="text-muted">{formatDate(complaint.locationCapturedAt)}</div>}
            {complaint.landmark && <div>{t('map.landmark')}: {complaint.landmark}</div>}
            <div className="text-muted">
              <i className="bi bi-geo me-1" aria-hidden="true"></i>{formatCoordinates(complaint.latitude, complaint.longitude)}
              {' · '}
              <a href={osmLink(complaint.latitude, complaint.longitude)} target="_blank" rel="noreferrer noopener">{t('map.openOsm')}</a>
            </div>
            {complaint.locationSource === 'GPS' && band === 'POOR' && <div className="text-warning">{t('map.gps.poorAdvice')}</div>}
            {complaint.locality && <div>{t('map.locality')}: {complaint.locality}{complaint.postalCode ? ` ${complaint.postalCode}` : ''}</div>}
          </div>
          <Suspense fallback={null}>
            <DirectionsPanel destination={{ latitude: complaint.latitude, longitude: complaint.longitude }} onRoute={setRoute} onOrigin={setOrigin} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
