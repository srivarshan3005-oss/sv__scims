import React, { useEffect, useState } from 'react';
import { announcementAPI } from '../../api';
import { useI18n } from '../../i18n/I18n';

const CLASS = { INFO: 'alert-info', WARNING: 'alert-warning', URGENT: 'alert-danger' };
const ICON = { INFO: 'bi-megaphone', WARNING: 'bi-exclamation-triangle', URGENT: 'bi-exclamation-octagon' };
const key = (a) => `scims.ann.${a.id}.${a.updatedAt || ''}`;

/** Published community announcements for the signed-in role. Dismissal lasts for the browser session only. */
export default function AnnouncementBanner() {
  const { t } = useI18n();
  const [items, setItems] = useState([]);
  useEffect(() => {
    let alive = true;
    announcementAPI.active().then(r => {
      if (!alive) return;
      const list = (r.data.data || []).filter(a => { try { return !sessionStorage.getItem(key(a)); } catch (e) { return true; } });
      setItems(list.slice(0, 3));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const dismiss = (a) => {
    try { sessionStorage.setItem(key(a), '1'); } catch (e) { /* storage unavailable: dismissal just lasts until re-render */ }
    setItems(list => list.filter(x => x.id !== a.id));
  };
  if (items.length === 0) return null;
  return (
    <section aria-label={t('ann.region')} className="mb-3">
      {items.map(a => (
        <div key={a.id} className={`alert ${CLASS[a.severity] || 'alert-info'} d-flex align-items-start gap-2 mb-2`} role={a.severity === 'URGENT' ? 'alert' : 'status'}>
          <i className={`bi ${ICON[a.severity] || 'bi-megaphone'} mt-1`} aria-hidden="true"></i>
          <div className="flex-grow-1">
            <strong>{a.title}</strong>
            <div style={{ whiteSpace: 'pre-wrap' }}>{a.body}</div>
          </div>
          <button type="button" className="btn-close" aria-label={t('common.dismiss')} onClick={() => dismiss(a)}></button>
        </div>
      ))}
    </section>
  );
}
