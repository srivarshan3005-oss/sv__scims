import React, { useEffect, useState } from 'react';
import { bulkAPI, subAdminActionAPI, subAdminAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

const STATUSES = ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'REJECTED', 'CLOSED'];

/**
 * Bulk status update for the selected complaints. The server checks every complaint individually
 * (department isolation, valid transitions), so a partial result is normal and is reported per complaint.
 */
export default function BulkBar({ role, selectedIds, onClear, onDone }) {
  const { t } = useI18n();
  const [status, setStatus] = useState('');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [team, setTeam] = useState([]);
  const [assignee, setAssignee] = useState('');

  // Possible assignees: own department team for Sub Admins; all active Sub Admins for the Super Admin
  // (the server still rejects any complaint whose department differs from the assignee's).
  useEffect(() => {
    if (selectedIds.length === 0) return;
    const load = role === 'admin'
      ? subAdminAPI.getAll({ size: 100 }).then(r => (r.data.data.content || []).filter(m => m.isActive !== false))
      : subAdminActionAPI.team().then(r => r.data.data || []);
    load.then(setTeam).catch(() => setTeam([]));
  }, [role, selectedIds.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (selectedIds.length === 0 && !result) return null;

  const runAssign = async () => {
    setBusy(true); setError(''); setResult(null);
    try {
      const res = await bulkAPI.assign(role, { ids: selectedIds, assigneeId: Number(assignee) });
      setResult(res.data.data);
      setAssignee('');
      onDone();
    } catch (e) { setError(getErrorMessage(e, t)); }
    finally { setBusy(false); }
  };

  const run = async () => {
    setBusy(true); setError(''); setResult(null);
    try {
      const res = await bulkAPI.status(role, { ids: selectedIds, status, remarks });
      setResult(res.data.data);
      setStatus(''); setRemarks('');
      onDone();
    } catch (e) { setError(getErrorMessage(e, t)); }
    finally { setBusy(false); }
  };
  const failed = result ? result.items.filter(i => !i.success) : [];

  return (
    <div className="card mb-3 bulk-bar" role="region" aria-label={t('bulk.region')}>
      <div className="card-body py-2">
        {selectedIds.length > 0 && (
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <strong>{t('bulk.selected', { n: selectedIds.length })}</strong>
            <select className="form-select form-select-sm w-auto" value={status} onChange={e => setStatus(e.target.value)} aria-label={t('bulk.newStatus')}>
              <option value="">{t('bulk.newStatus')}</option>
              {STATUSES.map(s => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </select>
            <input className="form-control form-control-sm w-auto" style={{ minWidth: 180 }} value={remarks} maxLength={500}
              onChange={e => setRemarks(e.target.value)} placeholder={t('bulk.remarks')} aria-label={t('bulk.remarks')} />
            <button type="button" className="btn btn-sm btn-primary" disabled={!status || busy} onClick={run}>
              {busy ? <span className="spinner-border spinner-border-sm" aria-hidden="true"></span> : t('bulk.apply')}
            </button>
            <span className="vr d-none d-md-block" aria-hidden="true"></span>
            <select className="form-select form-select-sm w-auto" value={assignee} onChange={e => setAssignee(e.target.value)} aria-label={t('bulk.assignTo')}>
              <option value="">{t('bulk.assignTo')}</option>
              {team.map(m => (
                <option key={m.id} value={m.id}>{m.fullName}{role === 'admin' && m.departmentName ? ` (${m.departmentName})` : ''}</option>
              ))}
            </select>
            <button type="button" className="btn btn-sm btn-outline-primary" disabled={!assignee || busy} onClick={runAssign}>
              {t('bulk.assignApply')}
            </button>
            <button type="button" className="btn btn-sm btn-link" onClick={onClear}>{t('bulk.clear')}</button>
          </div>
        )}
        {error && <div className="text-danger small mt-1" role="alert">{error}</div>}
        {result && (
          <div className="small mt-1" role="status">
            <strong>{t('bulk.result', { ok: result.succeeded, total: result.requested })}</strong>
            {failed.length > 0 && (
              <ul className="mb-0 mt-1">{failed.map(f => <li key={f.id}>#{f.id}: {f.message}</li>)}</ul>
            )}
            <button type="button" className="btn btn-sm btn-link p-0 ms-2" onClick={() => setResult(null)}>{t('common.dismiss')}</button>
          </div>
        )}
      </div>
    </div>
  );
}
