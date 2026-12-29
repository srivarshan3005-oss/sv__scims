import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { mapAPI, categoryAPI, departmentAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';
import SavedFilters from '../common/SavedFilters';

const ComplaintMap = lazy(() => import('../common/ComplaintMap'));
const EMPTY = { status: '', priority: '', categoryId: '', departmentId: '', from: '', to: '', search: '' };
const STATUSES = ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'REJECTED', 'CLOSED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

/**
 * Staff complaint map. role = 'admin' (all departments) or 'subadmin' (own department, enforced by the server).
 * compact = dashboard card: no filter form, just the map and a link to the full page.
 */
export default function StaffMapExplorer({ role, compact = false, height }) {
  const { t } = useI18n();
  const [filters, setFilters] = useState(EMPTY);
  const [data, setData] = useState({ points: [], limit: 0, truncated: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [showAreas, setShowAreas] = useState(false);
  const [areas, setAreas] = useState([]);
  const [areaError, setAreaError] = useState('');
  const reqId = useRef(0);

  useEffect(() => {
    if (compact) return;
    categoryAPI.getActive().then(r => setCategories(r.data.data || [])).catch(() => {});
    if (role === 'admin') departmentAPI.getActive().then(r => setDepartments(r.data.data || [])).catch(() => {});
  }, [compact, role]);

  const params = useCallback(() => {
    const p = {};
    Object.entries(filters).forEach(([k, v]) => { if (v !== '') p[k] = v; });
    if (role !== 'admin') delete p.departmentId;
    p.limit = compact ? 500 : 1500;
    return p;
  }, [filters, role, compact]);

  const load = useCallback(() => {
    const id = ++reqId.current;                        // ignore answers that arrive after a newer request
    setLoading(true);
    mapAPI.points(role, params())
      .then(r => { if (id === reqId.current) { setData(r.data.data); setError(''); } })
      .catch(e => { if (id === reqId.current) setError(getErrorMessage(e, t)); })
      .finally(() => { if (id === reqId.current) setLoading(false); });
  }, [role, params, t]);

  useEffect(() => {
    const h = setTimeout(load, 350);                   // debounces the search box
    return () => clearTimeout(h);
  }, [load]);

  useEffect(() => {
    if (!showAreas) { setAreas([]); return; }
    const p = {};
    if (filters.from) p.from = filters.from;
    if (filters.to) p.to = filters.to;
    if (role === 'admin' && filters.departmentId) p.departmentId = filters.departmentId;
    setAreaError('');
    mapAPI.areas(role, p)
      .then(r => setAreas((r.data.data.cells || []).map(c => ({ latitude: c.centerLatitude, longitude: c.centerLongitude, total: c.total, open: c.open, resolved: c.resolved }))))
      .catch(e => setAreaError(getErrorMessage(e, t)));
  }, [showAreas, filters.from, filters.to, filters.departmentId, role, t]);

  const set = (k) => (e) => setFilters(f => ({ ...f, [k]: e.target.value }));
  const detailPath = (c) => (role === 'admin' ? `/admin/complaints/${c.id}` : `/subadmin/complaints/${c.id}`);
  const mapHeight = height || (compact ? '340px' : '560px');

  const body = (
    <Suspense fallback={<div className="p-3 text-muted small" role="status">{t('map.loading')}</div>}>
      <ComplaintMap complaints={data.points} areas={showAreas ? areas : []} height={mapHeight} zoom={15} detailPath={detailPath}
        loading={loading} error={error} onRetry={load} emptyKey="mapx.empty" />
    </Suspense>
  );

  if (compact) {
    return (
      <div className="card mb-4">
        <div className="card-header d-flex justify-content-between align-items-center">
          <div><i className="bi bi-map text-primary me-2" aria-hidden="true"></i>{t('mapx.title')}</div>
          <Link to={`/${role}/map`} className="small">{t('mapx.openFull')}</Link>
        </div>
        <div className="card-body p-0">{body}</div>
        {data.truncated && <div className="card-footer small text-muted">{t('mapx.truncated', { n: data.limit })}</div>}
      </div>
    );
  }

  return (
    <>
      <div className="card mb-3">
        <div className="card-body">
          <form className="row g-2" onSubmit={e => e.preventDefault()} aria-label={t('mapx.filters')}>
            <div className="col-md-3"><input type="search" data-shortcut-search className="form-control form-control-sm" value={filters.search} maxLength={100}
              onChange={set('search')} placeholder={t('mapx.search')} aria-label={t('mapx.search')} /></div>
            <div className="col-6 col-md-2"><select className="form-select form-select-sm" value={filters.status} onChange={set('status')} aria-label={t('common.status')}>
              <option value="">{t('common.allStatuses')}</option>{STATUSES.map(s => <option key={s} value={s}>{t(`status.${s}`)}</option>)}</select></div>
            <div className="col-6 col-md-2"><select className="form-select form-select-sm" value={filters.priority} onChange={set('priority')} aria-label={t('common.priority')}>
              <option value="">{t('common.allPriorities')}</option>{PRIORITIES.map(p => <option key={p} value={p}>{t(`priority.${p}`)}</option>)}</select></div>
            <div className="col-6 col-md-2"><select className="form-select form-select-sm" value={filters.categoryId} onChange={set('categoryId')} aria-label={t('common.category')}>
              <option value="">{t('common.allCategories')}</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            {role === 'admin' && (
              <div className="col-6 col-md-3"><select className="form-select form-select-sm" value={filters.departmentId} onChange={set('departmentId')} aria-label={t('common.department')}>
                <option value="">{t('common.allDepartments')}</option>{departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
            )}
            <div className="col-6 col-md-2"><label className="visually-hidden" htmlFor="mx-from">{t('mapx.from')}</label>
              <input id="mx-from" type="date" className="form-control form-control-sm" value={filters.from} max={filters.to || undefined} onChange={set('from')} title={t('mapx.from')} /></div>
            <div className="col-6 col-md-2"><label className="visually-hidden" htmlFor="mx-to">{t('mapx.to')}</label>
              <input id="mx-to" type="date" className="form-control form-control-sm" value={filters.to} min={filters.from || undefined} onChange={set('to')} title={t('mapx.to')} /></div>
            <div className="col-auto d-flex align-items-center gap-3">
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setFilters(EMPTY)}>{t('common.reset')}</button>
              <div className="form-check mb-0">
                <input className="form-check-input" type="checkbox" id="mx-areas" checked={showAreas} onChange={e => setShowAreas(e.target.checked)} />
                <label className="form-check-label small" htmlFor="mx-areas">{t('mapx.areas')}</label>
              </div>
            </div>
          </form>
          <div className="mt-2">
            <SavedFilters scope={role === 'admin' ? 'ADMIN_MAP' : 'SUBADMIN_MAP'} current={filters} onApply={f => setFilters({ ...EMPTY, ...f })} />
          </div>
        </div>
      </div>
      <div className="small text-muted mb-2" role="status" aria-live="polite">
        {loading ? t('map.updating') : t('mapx.count', { n: data.points.length })}
        {data.truncated && <span className="text-warning ms-2">{t('mapx.truncated', { n: data.limit })}</span>}
        {areaError && <span className="text-danger ms-2">{areaError}</span>}
      </div>
      <div className="card"><div className="card-body p-0">{body}</div></div>
      {showAreas && areas.length > 0 && (
        <div className="card mt-3">
          <div className="card-header">{t('mapx.topAreas')}</div>
          <div className="table-responsive">
            <table className="table table-sm mb-0">
              <thead><tr><th scope="col">{t('mapx.area')}</th><th scope="col">{t('mapx.total')}</th><th scope="col">{t('mapx.open')}</th><th scope="col">{t('mapx.resolved')}</th></tr></thead>
              <tbody>{areas.slice(0, 10).map(a => (
                <tr key={`${a.latitude}:${a.longitude}`}><td>{a.latitude.toFixed(3)}, {a.longitude.toFixed(3)}</td><td>{a.total}</td><td>{a.open}</td><td>{a.resolved}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <div className="card-footer small text-muted">{t('mapx.areaNote')}</div>
        </div>
      )}
    </>
  );
}
