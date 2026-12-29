import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../components/common/Layout';
import { useAuth } from '../utils/AuthContext';
import { useI18n } from '../i18n/I18n';
import { reportAPI, departmentAPI, downloadBlob } from '../api';
import { getErrorMessage } from '../utils/helpers';
import { roleOf } from './NotificationsPage';
import { Link } from 'react-router-dom';
import { buildTablePdf } from '../utils/pdfExport';

const iso = (d) => d.toISOString().slice(0, 10);

const Bars = ({ data, empty }) => {
  const entries = Object.entries(data || {}); const max = Math.max(1, ...entries.map(([, v]) => v));
  if (!entries.length) return <p className="text-muted mb-0">{empty}</p>;
  return (
    <div role="list">
      {entries.map(([k, v], i) => (
        <div key={k} role="listitem" className="mb-2">
          <div className="d-flex justify-content-between small"><span>{k.replace('_', ' ')}</span><strong>{v}</strong></div>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(v / max) * 100}%`, background: `var(--chart-${(i % 5) + 1})` }}></div></div>
        </div>
      ))}
    </div>
  );
};

export default function ReportsPage() {
  const auth = useAuth(); const role = roleOf(auth); const { t } = useI18n();
  const today = new Date(); const monthAgo = new Date(Date.now() - 30 * 864e5);
  const [from, setFrom] = useState(iso(monthAgo)); const [to, setTo] = useState(iso(today)); const [dept, setDept] = useState('');
  const [depts, setDepts] = useState([]); const [data, setData] = useState(null);
  const [extras, setExtras] = useState(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');

  useEffect(() => { if (role === 'admin') departmentAPI.getActive().then(r => setDepts(r.data.data || [])).catch(() => {}); }, [role]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = { from, to, ...(role === 'admin' && dept ? { departmentId: dept } : {}) };
      const res = role === 'admin' ? await reportAPI.adminSummary(params) : await reportAPI.subSummary(params);
      setData(res.data.data);
      const ex = role === 'admin' ? await reportAPI.adminExtras(params) : await reportAPI.subExtras(params);
      setExtras(ex.data.data);
    } catch (e) { setError(getErrorMessage(e, t)); } finally { setLoading(false); }
  }, [from, to, dept, role, t]);
  useEffect(() => { load(); }, [load]);

  const exportCsv = async () => {
    const params = { from, to, ...(role === 'admin' && dept ? { departmentId: dept } : {}) };
    const res = role === 'admin' ? await reportAPI.adminCsv(params) : await reportAPI.subCsv(params);
    downloadBlob(res.data, `scims-complaints-${from}_${to}.csv`);
  };
  const exportPdf = async () => {
    if (!data) return;
    const cols = [{ key: 'department', label: 'Department' }, { key: 'total', label: 'Total' }, { key: 'resolved', label: 'Resolved' },
      { key: 'overdue', label: 'Overdue' }, { key: 'avg', label: 'Avg resolution (h)' }];
    const rows = data.departments.map((d) => ({ department: d.department, total: d.total, resolved: d.resolved, overdue: d.overdue, avg: d.avgResolutionHours ?? 'n/a' }));
    try {
      downloadBlob(await buildTablePdf({ title: 'SCIMS complaint summary', subtitle: `${from} - ${to}; total ${data.total}, resolved ${data.resolved}, overdue open ${data.overdueOpen}, escalated ${data.escalated}`, columns: cols, rows }), `scims-summary-${from}_${to}.pdf`);
    } catch (e) { setError(getErrorMessage(e, t)); }
  };
  const na = t('rep.na');
  const kpi = (label, value) => (<div className="col-6 col-lg-4 col-xl-2"><div className="stat-card h-100"><div className="stat-label">{label}</div><div className="stat-value">{value}</div></div></div>);

  return (
    <Layout role={role} title={t('rep.title')} subtitle={t('rep.sub')}>
      <div className="glass p-3 mb-4 d-flex flex-wrap gap-3 align-items-end">
        <div><label className="form-label small" htmlFor="rf">{t('rep.from')}</label><input id="rf" type="date" className="form-control" value={from} max={to} onChange={e => setFrom(e.target.value)} /></div>
        <div><label className="form-label small" htmlFor="rt">{t('rep.to')}</label><input id="rt" type="date" className="form-control" value={to} min={from} onChange={e => setTo(e.target.value)} /></div>
        {role === 'admin' && (
          <div><label className="form-label small" htmlFor="rd">{t('rep.dept')}</label>
            <select id="rd" className="form-select" value={dept} onChange={e => setDept(e.target.value)}>
              <option value="">{t('rep.all')}</option>{depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select></div>)}
        <button type="button" className="btn btn-ghost" onClick={load}><i className="bi bi-arrow-clockwise me-1"></i>{t('rep.refresh')}</button>
        <button type="button" className="btn btn-ghost ms-auto no-print" onClick={() => window.print()} title={t('rep.pdfHelp')}><i className="bi bi-file-earmark-pdf me-1"></i>{t('rep.pdf')}</button>
        <button type="button" className="btn btn-ghost no-print" onClick={exportPdf} disabled={!data}><i className="bi bi-file-earmark-pdf me-1" aria-hidden="true"></i>{t('sr.pdf')}</button>
        <button type="button" className="btn btn-primary no-print" onClick={exportCsv}><i className="bi bi-download me-1"></i>{t('rep.csv')}</button>
      </div>
      <div className="d-flex gap-2 mb-3 no-print">
        <Link className="btn btn-sm btn-outline-secondary" to={`/${role === 'admin' ? 'admin' : 'subadmin'}/reports/pending`}>{t('sr.pending.title')}</Link>
        <Link className="btn btn-sm btn-outline-secondary" to={`/${role === 'admin' ? 'admin' : 'subadmin'}/reports/resolved`}>{t('sr.resolved.title')}</Link>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {loading && !data && <div className="skeleton" style={{ height: 140, borderRadius: 18 }} aria-busy="true"></div>}
      {data && (data.total === 0 ? <div className="glass p-5 text-center text-muted">{t('rep.noData')}</div> : (
        <>
          <div className="row g-3 mb-4">
            {kpi(t('rep.total'), data.total)}{kpi(t('rep.resolved'), data.resolved)}
            {kpi(t('rep.avg'), data.avgResolutionHours ?? na)}{kpi(t('rep.overdue'), data.overdueOpen)}
            {kpi(t('rep.escalated'), data.escalated)}{kpi(t('rep.sla'), data.slaCompliancePercent == null ? na : `${data.slaCompliancePercent}%`)}
          </div>
          <div className="row g-3 mb-4">
            <div className="col-lg-4"><div className="card h-100"><div className="card-body"><h6 className="fw-bold">{t('rep.byStatus')}</h6><Bars data={data.byStatus} empty={t('rep.noData')} /></div></div></div>
            <div className="col-lg-4"><div className="card h-100"><div className="card-body"><h6 className="fw-bold">{t('rep.byPriority')}</h6><Bars data={data.byPriority} empty={t('rep.noData')} /></div></div></div>
            <div className="col-lg-4"><div className="card h-100"><div className="card-body"><h6 className="fw-bold">{t('rep.byCategory')}</h6><Bars data={data.byCategory} empty={t('rep.noData')} /></div></div></div>
          </div>
          <div className="card"><div className="card-body">
            <h6 className="fw-bold mb-3">{t('rep.byDept')}</h6>
            <div className="table-responsive"><table className="table align-middle mb-0">
              <thead><tr><th>{t('rep.dept')}</th><th>{t('rep.total')}</th><th>{t('rep.resolved')}</th><th>{t('rep.overdue')}</th><th>{t('rep.avg')}</th></tr></thead>
              <tbody>{data.departments.map(d => (
                <tr key={d.department}><td>{d.department}</td><td>{d.total}</td><td>{d.resolved}</td><td>{d.overdue}</td><td>{d.avgResolutionHours ?? na}</td></tr>))}</tbody>
            </table></div>
          </div></div>
          {extras && (
            <div className="row g-3 mt-1">
              <div className="col-lg-6"><div className="card h-100"><div className="card-body">
                <h6 className="fw-bold mb-3">{t('rep.locality')}</h6>
                {extras.localities.length === 0 ? <p className="text-muted mb-0">{t('rep.noLocality')}</p> : (
                  <div className="table-responsive"><table className="table table-sm align-middle mb-0">
                    <thead><tr><th>{t('map.locality')}</th><th>{t('rep.total')}</th><th>{t('rep.open')}</th><th>{t('rep.resolved')}</th></tr></thead>
                    <tbody>{extras.localities.map(r => <tr key={r.locality}><td>{r.locality}</td><td>{r.total}</td><td>{r.open}</td><td>{r.resolved}</td></tr>)}</tbody>
                  </table></div>)}
                {extras.withoutLocality > 0 && <div className="small text-muted mt-2">{t('rep.withoutLocality', { n: extras.withoutLocality })}</div>}
              </div></div></div>
              <div className="col-lg-6"><div className="card h-100"><div className="card-body">
                <h6 className="fw-bold mb-3">{t('rep.ageing')}</h6>
                <Bars data={Object.fromEntries(extras.openAgeing.map((b, i) => [t(`rep.age.${i}`), b.count]))} empty={t('rep.noData')} />
              </div></div></div>
            </div>)}
        </>))}
    </Layout>
  );
}
