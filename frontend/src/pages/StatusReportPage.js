import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/common/Layout';
import { useAuth } from '../utils/AuthContext';
import { useI18n } from '../i18n/I18n';
import { adminComplaintAPI, subAdminComplaintAPI, departmentAPI, downloadBlob } from '../api';
import { getErrorMessage } from '../utils/helpers';
import { roleOf } from './NotificationsPage';
import { toCsv } from '../utils/csv';
import { buildTablePdf } from '../utils/pdfExport';

const iso = (d) => d.toISOString().slice(0, 10);
const KINDS = { pending: ['PENDING', 'IN_PROGRESS'], resolved: ['RESOLVED', 'CLOSED'] };
const PAGE = 20;

/** Dedicated Pending / Resolved complaint report. Every number and row comes from the complaint records. */
export default function StatusReportPage({ kind }) {
  const auth = useAuth(); const role = roleOf(auth); const { t } = useI18n();
  const statuses = KINDS[kind];
  const api = role === 'admin' ? adminComplaintAPI : subAdminComplaintAPI;
  const [status, setStatus] = useState(statuses[0]);
  const [from, setFrom] = useState(iso(new Date(Date.now() - 90 * 864e5)));
  const [to, setTo] = useState(iso(new Date()));
  const [dept, setDept] = useState('');
  const [depts, setDepts] = useState([]);
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (role === 'admin') departmentAPI.getActive().then((r) => setDepts(r.data.data || [])).catch(() => {}); }, [role]);

  const params = useCallback((p, size) => ({ status, from, to, page: p, size, ...(role === 'admin' && dept ? { departmentId: dept } : {}) }), [status, from, to, dept, role]);

  const load = useCallback(async () => {
    setError('');
    try { const res = await api.getAll(params(page, PAGE)); setData(res.data.data); }
    catch (e) { setError(getErrorMessage(e, t)); }
  }, [api, params, page, t]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(0); }, [status, from, to, dept]);

  const columns = [
    { key: 'referenceNumber', label: t('sr.col.ref') }, { key: 'title', label: t('sr.col.title') },
    { key: 'categoryName', label: t('sr.col.category') }, { key: 'departmentName', label: t('sr.col.dept') },
    { key: 'priority', label: t('sr.col.priority') }, { key: 'status', label: t('sr.col.status') },
    { key: 'locality', label: t('sr.col.locality') }, { key: 'createdDate', label: t('sr.col.created') },
  ];
  const toRow = (c) => ({ ...c, createdDate: c.createdAt ? String(c.createdAt).slice(0, 10) : '' });

  const fetchAll = async () => {
    const rows = []; let p = 0; let last = false;
    while (!last && p < 20) {
      const res = await api.getAll(params(p, 100));
      const d = res.data.data; rows.push(...d.content.map(toRow)); last = d.last; p += 1;
    }
    return { rows, truncated: !last };
  };

  const exportAs = async (type) => {
    setBusy(true); setError('');
    try {
      const { rows, truncated } = await fetchAll();
      const name = `scims-${kind}-${from}_${to}`;
      if (type === 'csv') downloadBlob(new Blob([toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }), `${name}.csv`);
      else downloadBlob(await buildTablePdf({
        title: t(`sr.${kind}.title`), subtitle: `${status}, ${from} - ${to}, ${rows.length} complaints`, columns, rows,
        note: truncated ? 'Only the first 2000 complaints are included.' : undefined }), `${name}.pdf`);
    } catch (e) { setError(getErrorMessage(e, t)); } finally { setBusy(false); }
  };

  return (
    <Layout role={role} title={t(`sr.${kind}.title`)} subtitle={t(`sr.${kind}.sub`)}>
      <div className="glass p-3 mb-3 d-flex flex-wrap gap-3 align-items-end">
        <div><label className="form-label small" htmlFor="sr-status">{t('sr.status')}</label>
          <select id="sr-status" className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            {statuses.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select></div>
        <div><label className="form-label small" htmlFor="sr-from">{t('rep.from')}</label>
          <input id="sr-from" type="date" className="form-control" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="form-label small" htmlFor="sr-to">{t('rep.to')}</label>
          <input id="sr-to" type="date" className="form-control" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></div>
        {role === 'admin' && (
          <div><label className="form-label small" htmlFor="sr-dept">{t('rep.dept')}</label>
            <select id="sr-dept" className="form-select" value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">{t('rep.all')}</option>{depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select></div>)}
        <div className="ms-auto d-flex gap-2">
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => exportAs('csv')}><i className="bi bi-filetype-csv me-1" aria-hidden="true"></i>{t('rep.csv')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => exportAs('pdf')}><i className="bi bi-file-earmark-pdf me-1" aria-hidden="true"></i>{t('sr.pdf')}</button>
        </div>
      </div>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {data && (
        <>
          <p className="mb-2" role="status"><strong>{data.totalElements}</strong> {t('sr.count')}</p>
          {data.content.length === 0 ? <div className="glass p-5 text-center text-muted">{t('rep.noData')}</div> : (
            <div className="table-responsive">
              <table className="table align-middle">
                <thead><tr>{columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}</tr></thead>
                <tbody>{data.content.map((c) => {
                  const r = toRow(c);
                  return (<tr key={c.id}>{columns.map((col, i) => <td key={col.key}>{i === 0
                    ? <Link to={`/${role === 'admin' ? 'admin' : 'subadmin'}/complaints/${c.id}`}>{r[col.key]}</Link> : (col.key === 'status' ? t(`status.${r.status}`) : (r[col.key] || '-'))}</td>)}</tr>);
                })}</tbody>
              </table>
            </div>)}
          {data.totalPages > 1 && (
            <nav className="d-flex justify-content-between align-items-center" aria-label={t('sr.pages')}>
              <button type="button" className="btn btn-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>{t('common.prev')}</button>
              <span className="small">{page + 1} / {data.totalPages}</span>
              <button type="button" className="btn btn-ghost" disabled={data.last} onClick={() => setPage(page + 1)}>{t('common.next')}</button>
            </nav>)}
        </>)}
    </Layout>
  );
}
