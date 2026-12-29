import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { departmentAPI, serviceAreaAPI } from '../../api';
import { useI18n } from '../../i18n/I18n';
import { getErrorMessage } from '../../utils/helpers';
import { validateCoordinates } from '../../utils/geo';

const EMPTY = { name: '', minLat: '', maxLat: '', minLng: '', maxLng: '' };

/** Super Admin: rectangular service areas per department, plus a rule-based "which department covers this point" check. */
export default function AdminServiceAreas() {
  const { t } = useI18n();
  const [depts, setDepts] = useState([]);
  const [deptId, setDeptId] = useState('');
  const [areas, setAreas] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [test, setTest] = useState({ lat: '', lng: '', result: null });

  useEffect(() => { departmentAPI.getActive().then((r) => { const d = r.data.data || []; setDepts(d); if (d[0]) setDeptId(String(d[0].id)); }).catch((e) => setError(getErrorMessage(e, t))); }, [t]);

  const load = useCallback(async () => {
    if (!deptId) return;
    try { setAreas((await serviceAreaAPI.list(deptId)).data.data || []); } catch (e) { setError(getErrorMessage(e, t)); }
  }, [deptId, t]);
  useEffect(() => { load(); }, [load]);

  const num = (v) => (v === '' ? NaN : Number(v));
  const add = async (e) => {
    e.preventDefault(); setError('');
    const b = { minLat: num(form.minLat), maxLat: num(form.maxLat), minLng: num(form.minLng), maxLng: num(form.maxLng) };
    if (!form.name.trim()) return setError(t('sa.nameReq'));
    if (!validateCoordinates(b.minLat, b.minLng).ok || !validateCoordinates(b.maxLat, b.maxLng).ok || !(b.minLat < b.maxLat) || !(b.minLng < b.maxLng)) return setError(t('sa.boxBad'));
    try { await serviceAreaAPI.create(deptId, { name: form.name.trim(), ...b, active: true }); setForm(EMPTY); load(); }
    catch (err) { setError(getErrorMessage(err, t)); }
  };
  const remove = async (id) => { try { await serviceAreaAPI.remove(id); load(); } catch (err) { setError(getErrorMessage(err, t)); } };
  const toggle = async (a) => { try { await serviceAreaAPI.update(a.id, { ...a, active: !a.active }); load(); } catch (err) { setError(getErrorMessage(err, t)); } };

  const runTest = async (e) => {
    e.preventDefault(); setError('');
    const lat = num(test.lat); const lng = num(test.lng);
    if (!validateCoordinates(lat, lng).ok) return setError(t('sa.pointBad'));
    try { setTest({ ...test, result: (await serviceAreaAPI.suggest(lat, lng)).data.data || [] }); } catch (err) { setError(getErrorMessage(err, t)); }
  };

  const field = (key, label) => (
    <div className="col-6 col-md-2"><label className="form-label small" htmlFor={`sa-${key}`}>{label}</label>
      <input id={`sa-${key}`} className="form-control" inputMode="decimal" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>
  );

  return (
    <Layout role="admin" title={t('sa.title')} subtitle={t('sa.sub')}>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="glass p-3 mb-3">
        <label className="form-label small" htmlFor="sa-dept">{t('inv.department')}</label>
        <select id="sa-dept" className="form-select" style={{ maxWidth: 360 }} value={deptId} onChange={(e) => setDeptId(e.target.value)}>
          {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div className="card mb-3"><div className="card-body">
        <h6 className="fw-bold mb-3">{t('sa.add')}</h6>
        <form onSubmit={add} noValidate className="row g-2 align-items-end">
          <div className="col-12 col-md-4"><label className="form-label small" htmlFor="sa-name">{t('sa.name')}</label>
            <input id="sa-name" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} /></div>
          {field('minLat', t('sa.minLat'))}{field('maxLat', t('sa.maxLat'))}{field('minLng', t('sa.minLng'))}{field('maxLng', t('sa.maxLng'))}
          <div className="col-12 col-md-2"><button className="btn btn-primary w-100" type="submit">{t('sa.addBtn')}</button></div>
        </form>
        <div className="form-text">{t('sa.help')}</div>
      </div></div>
      <div className="card mb-3"><div className="table-responsive"><table className="table align-middle mb-0">
        <caption className="visually-hidden">{t('sa.title')}</caption>
        <thead><tr><th scope="col">{t('sa.name')}</th><th scope="col">{t('sa.box')}</th><th scope="col">{t('inv.status')}</th><th scope="col"></th></tr></thead>
        <tbody>
          {areas.length === 0 && <tr><td colSpan={4} className="text-center text-muted py-3">{t('sa.none')}</td></tr>}
          {areas.map((a) => (
            <tr key={a.id}><td>{a.name}</td><td className="small">{a.minLat}…{a.maxLat} / {a.minLng}…{a.maxLng}</td>
              <td><span className={`badge ${a.active ? 'bg-success' : 'bg-secondary'}`}>{t(a.active ? 'l.active' : 'l.inactive')}</span></td>
              <td className="text-end"><button className="btn btn-sm btn-outline-secondary me-2" onClick={() => toggle(a)}>{t(a.active ? 'l.deactivate' : 'l.activate')}</button>
                <button className="btn btn-sm btn-outline-danger" onClick={() => remove(a.id)}>{t('l.delete')}</button></td></tr>
          ))}
        </tbody>
      </table></div></div>
      <div className="card"><div className="card-body">
        <h6 className="fw-bold mb-3">{t('sa.test')}</h6>
        <form onSubmit={runTest} noValidate className="row g-2 align-items-end">
          <div className="col-6 col-md-3"><label className="form-label small" htmlFor="sa-tlat">{t('map.lat')}</label><input id="sa-tlat" className="form-control" value={test.lat} onChange={(e) => setTest({ ...test, lat: e.target.value })} inputMode="decimal" /></div>
          <div className="col-6 col-md-3"><label className="form-label small" htmlFor="sa-tlng">{t('map.lng')}</label><input id="sa-tlng" className="form-control" value={test.lng} onChange={(e) => setTest({ ...test, lng: e.target.value })} inputMode="decimal" /></div>
          <div className="col-12 col-md-3"><button className="btn btn-outline-primary" type="submit">{t('sa.testBtn')}</button></div>
        </form>
        {test.result && (test.result.length === 0 ? <div className="mt-3 text-muted">{t('sa.noMatch')}</div> : (
          <ul className="mt-3 mb-0">{test.result.map((r, i) => <li key={i}>{r.departmentName} — {r.areaName}</li>)}</ul>))}
      </div></div>
    </Layout>
  );
}
