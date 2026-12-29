import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/common/Layout';
import { useAuth } from '../utils/AuthContext';
import { useI18n } from '../i18n/I18n';
import { notificationAPI } from '../api';
import { formatDate, getErrorMessage } from '../utils/helpers';

export const roleOf = ({ isAdmin, isSubAdmin }) => (isAdmin ? 'admin' : isSubAdmin ? 'subadmin' : 'citizen');
const complaintPath = (role, id) => (role === 'admin' ? `/admin/complaints/${id}` : role === 'subadmin' ? `/subadmin/complaints/${id}` : `/citizen/complaints/${id}`);
const ICONS = { COMPLAINT_SUBMITTED: 'bi-inbox', ASSIGNED: 'bi-person-check', STATUS_CHANGED: 'bi-arrow-repeat', RESOLVED: 'bi-check-circle',
  REOPENED: 'bi-arrow-counterclockwise', SLA_WARNING: 'bi-hourglass-split', ESCALATED: 'bi-exclamation-triangle' };

export default function NotificationsPage() {
  const auth = useAuth(); const role = roleOf(auth);
  const { t } = useI18n(); const navigate = useNavigate();
  const [items, setItems] = useState([]); const [page, setPage] = useState(0); const [last, setLast] = useState(true);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');

  const load = useCallback(async (p) => {
    setLoading(true); setError('');
    try {
      const d = (await notificationAPI.list(p)).data.data;
      setItems(prev => (p === 0 ? d.content : [...prev, ...d.content])); setPage(p); setLast(d.last);
    } catch (e) { setError(getErrorMessage(e, t)); } finally { setLoading(false); }
  }, [t]);
  useEffect(() => { load(0); }, [load]);

  const open = async (n) => {
    if (!n.read) { try { await notificationAPI.markRead(n.id); setItems(l => l.map(x => x.id === n.id ? { ...x, read: true } : x)); } catch { /* non-fatal */ } }
    if (n.complaintId) navigate(complaintPath(role, n.complaintId));
  };
  const markAll = async () => { await notificationAPI.markAllRead(); setItems(l => l.map(x => ({ ...x, read: true }))); };
  const unread = items.filter(i => !i.read).length;

  return (
    <Layout role={role} title={t('notif.title')} subtitle={t('notif.sub')}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <span className="text-muted">{unread} {t('notif.unread')}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={markAll} disabled={!unread}>{t('notif.markAll')}</button>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {!loading && !items.length && !error && (
        <div className="empty-state glass p-5 text-center"><i className="bi bi-bell-slash display-5 text-muted"></i><p className="mt-3 mb-0 text-muted">{t('notif.none')}</p></div>
      )}
      <div className="d-grid gap-2">
        {items.map(n => (
          <button key={n.id} type="button" onClick={() => open(n)} className={`glass notif-item text-start ${n.read ? '' : 'unread'}`}>
            <i className={`bi ${ICONS[n.type] || 'bi-bell'} notif-icon`}></i>
            <span className="flex-grow-1">
              <strong className="d-block">{n.title}</strong>
              <span className="text-muted small d-block">{n.message}</span>
              <span className="text-muted small">{formatDate(n.createdAt)}</span>
            </span>
            {!n.read && <span className="notif-pip" aria-label={t('notif.unread')}></span>}
          </button>
        ))}
      </div>
      {loading && <div className="skeleton mt-2" style={{ height: 72, borderRadius: 14 }} aria-busy="true"></div>}
      {!last && !loading && <button type="button" className="btn btn-ghost mt-3" onClick={() => load(page + 1)}>{t('notif.more')}</button>}
    </Layout>
  );
}
