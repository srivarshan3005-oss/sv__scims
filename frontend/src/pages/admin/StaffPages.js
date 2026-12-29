import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { staffAPI } from '../../api';
import { useI18n } from '../../i18n/I18n';
import { getErrorMessage, formatDate } from '../../utils/helpers';

function ActivityTable({ load }) {
  const { t } = useI18n();
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    load(page).then((r) => { if (live) setData(r.data.data); }).catch((e) => { if (live) setError(getErrorMessage(e, t)); });
    return () => { live = false; };
  }, [load, page, t]);
  if (error) return <div className="alert alert-danger" role="alert">{error}</div>;
  if (!data) return <div role="status">{t('common.loading')}</div>;
  return (
    <div>
      <div className="table-responsive"><table className="table table-sm align-middle mb-2">
        <caption className="visually-hidden">{t('staff.activity')}</caption>
        <thead><tr><th scope="col">{t('audit.when')}</th><th scope="col">{t('audit.action')}</th><th scope="col">{t('audit.entity')}</th></tr></thead>
        <tbody>
          {data.content.length === 0 && <tr><td colSpan={3} className="text-center text-muted py-3">{t('staff.noActivity')}</td></tr>}
          {data.content.map((a) => <tr key={a.id}><td className="text-nowrap">{formatDate(a.at)}</td><td><code>{a.action}</code></td><td>{a.entityType ? `${a.entityType} #${a.entityId ?? ''}` : '—'}</td></tr>)}
        </tbody>
      </table></div>
      <div className="d-flex gap-2">
        <button className="btn btn-sm btn-outline-secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>{t('common.prev')}</button>
        <button className="btn btn-sm btn-outline-secondary" disabled={data.last} onClick={() => setPage(page + 1)}>{t('common.next')}</button>
      </div>
    </div>
  );
}

/** Super Admin: every Sub Admin's open / overdue / recently resolved counts, and each person's recorded activity. */
export function AdminStaff() {
  const { t } = useI18n();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  useEffect(() => { staffAPI.workload().then((r) => setRows(r.data.data || [])).catch((e) => setError(getErrorMessage(e, t))); }, [t]);
  const loadActivity = useCallback((page) => staffAPI.activity(selected.userId, page), [selected]);
  return (
    <Layout role="admin" title={t('staff.title')} subtitle={t('staff.sub')}>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="card mb-3"><div className="table-responsive"><table className="table align-middle mb-0">
        <caption className="visually-hidden">{t('staff.title')}</caption>
        <thead><tr><th scope="col">{t('auth.fullName')}</th><th scope="col">{t('inv.department')}</th><th scope="col">{t('staff.open')}</th><th scope="col">{t('rep.overdue')}</th><th scope="col">{t('staff.resolved30')}</th><th scope="col"></th></tr></thead>
        <tbody>
          {rows && rows.length === 0 && <tr><td colSpan={6} className="text-center text-muted py-3">{t('staff.none')}</td></tr>}
          {(rows || []).map((r) => (
            <tr key={r.userId}><td>{r.fullName}{!r.active && <span className="badge bg-secondary ms-2">{t('l.inactive')}</span>}<div className="small text-muted">{r.email}</div></td>
              <td>{r.department || '—'}</td><td>{r.open}</td><td className={r.overdue > 0 ? 'text-danger fw-semibold' : ''}>{r.overdue}</td><td>{r.resolvedLast30Days}</td>
              <td className="text-end"><button className="btn btn-sm btn-outline-primary" onClick={() => setSelected(r)}>{t('staff.activity')}</button></td></tr>))}
        </tbody>
      </table></div></div>
      {selected && (<div className="card"><div className="card-body">
        <h6 className="fw-bold mb-3">{t('staff.activity')}: {selected.fullName}</h6>
        <ActivityTable key={selected.userId} load={loadActivity} />
      </div></div>)}
    </Layout>
  );
}

/** Sub Admin: own recorded activity only. */
export function MyActivity() {
  const { t } = useI18n();
  const load = useCallback((page) => staffAPI.mine(page), []);
  return (
    <Layout role="subadmin" title={t('staff.myActivity')} subtitle={t('staff.myActivitySub')}>
      <div className="card"><div className="card-body"><ActivityTable load={load} /></div></div>
    </Layout>
  );
}
