import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { useI18n } from '../../i18n/I18n';
import { auditAPI } from '../../api';
import { formatDate, getErrorMessage } from '../../utils/helpers';

const ACTIONS = ['', 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'USER_REGISTERED', 'COMPLAINT_CREATED', 'COMPLAINT_STATUS_CHANGED', 'COMPLAINT_ASSIGNED',
  'COMPLAINT_REOPENED', 'COMPLAINT_CONFIRMED', 'COMPLAINT_DELETED', 'COMPLAINT_ESCALATED', 'EVIDENCE_VIEWED', 'SLA_POLICY_SAVED', 'SLA_POLICY_DELETED', 'REPORT_EXPORTED',
  // security events
  'LOGIN_WRONG_PORTAL', 'PASSWORD_RESET_REQUESTED', 'PASSWORD_RESET_COMPLETED', 'PASSWORD_CHANGED', 'PASSWORD_CHANGE_REJECTED', 'EMAIL_CHANGE_REQUESTED',
  'EMAIL_CHANGED', 'EMAIL_VERIFIED', 'SESSION_REVOKED', 'ACCOUNT_DEACTIVATED', 'ENROLLMENT_INVITED', 'ENROLLMENT_REVOKED', 'ENROLLED_ADMIN',
  'ENROLLED_SUB_ADMIN', 'BOOTSTRAP_ADMIN_CREATED', 'PROFILE_UPDATED'];

export default function AdminAuditLog() {
  const { t } = useI18n();
  const [action, setAction] = useState(''); const [page, setPage] = useState(0);
  const [data, setData] = useState(null); const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try { setData((await auditAPI.list({ action: action || undefined, page, size: 25 })).data.data); }
    catch (e) { setError(getErrorMessage(e, t)); }
  }, [action, page, t]);
  useEffect(() => { load(); }, [load]);

  return (
    <Layout role="admin" title={t('audit.title')} subtitle={t('audit.sub')}>
      <div className="glass p-3 mb-3"><label className="form-label small" htmlFor="aa">{t('audit.action')}</label>
        <select id="aa" className="form-select" style={{ maxWidth: 320 }} value={action} onChange={e => { setPage(0); setAction(e.target.value); }}>
          {ACTIONS.map(a => <option key={a} value={a}>{a || '—'}</option>)}</select></div>
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="card"><div className="table-responsive"><table className="table align-middle mb-0">
        <thead><tr><th>{t('audit.when')}</th><th>{t('audit.actor')}</th><th>{t('audit.action')}</th><th>{t('audit.entity')}</th><th>{t('audit.change')}</th></tr></thead>
        <tbody>
          {data?.content.map(a => (
            <tr key={a.id}><td className="text-nowrap">{formatDate(a.createdAt)}</td><td>{a.actorEmail || '—'}</td><td><code>{a.action}</code></td>
              <td>{a.entityType}{a.entityId ? ` #${a.entityId}` : ''}</td>
              <td className="small text-muted">{a.oldValue ? `${a.oldValue} → ` : ''}{a.newValue || ''}</td></tr>))}
          {data && !data.content.length && <tr><td colSpan={5} className="text-center text-muted py-4">{t('audit.none')}</td></tr>}
        </tbody></table></div></div>
      {data && data.totalPages > 1 && (
        <div className="d-flex gap-2 mt-3 align-items-center">
          <button type="button" className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>‹</button>
          <span className="small text-muted">{page + 1} / {data.totalPages}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={data.last} onClick={() => setPage(p => p + 1)}>›</button>
        </div>)}
    </Layout>
  );
}
