import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { useI18n } from '../../i18n/I18n';
import { slaAPI, departmentAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';

const PRIORITIES = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

function Row({ policy, deptName, onSaved, onDeleted, t }) {
  const [f, setF] = useState({ resolutionHours: policy.resolutionHours, warnBeforeHours: policy.warnBeforeHours,
    escalationEnabled: policy.escalationEnabled, active: policy.active });
  const [msg, setMsg] = useState(null);
  const save = async () => {
    setMsg(null);
    try { await slaAPI.save({ departmentId: policy.departmentId, priority: policy.priority, ...f,
      resolutionHours: Number(f.resolutionHours), warnBeforeHours: Number(f.warnBeforeHours) }); setMsg({ ok: true, text: t('sla.saved') }); onSaved(); }
    catch (e) { setMsg({ ok: false, text: getErrorMessage(e, t) }); }
  };
  return (
    <tr>
      <td>{deptName}</td><td>{policy.priority}</td>
      <td><input aria-label={t('sla.hours')} type="number" min="1" className="form-control form-control-sm" style={{ width: 100 }} value={f.resolutionHours} onChange={e => setF({ ...f, resolutionHours: e.target.value })} /></td>
      <td><input aria-label={t('sla.warn')} type="number" min="0" className="form-control form-control-sm" style={{ width: 90 }} value={f.warnBeforeHours} onChange={e => setF({ ...f, warnBeforeHours: e.target.value })} /></td>
      <td><input aria-label={t('sla.escalate')} type="checkbox" className="form-check-input" checked={f.escalationEnabled} onChange={e => setF({ ...f, escalationEnabled: e.target.checked })} /></td>
      <td><input aria-label={t('sla.active')} type="checkbox" className="form-check-input" checked={f.active} onChange={e => setF({ ...f, active: e.target.checked })} /></td>
      <td className="text-nowrap">
        <button type="button" className="btn btn-primary btn-sm me-1" onClick={save}>{t('sla.save')}</button>
        {policy.departmentId && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDeleted(policy.id)}>{t('sla.delete')}</button>}
        {msg && <span className={`ms-2 small text-${msg.ok ? 'success' : 'danger'}`} role="status">{msg.text}</span>}
      </td>
    </tr>
  );
}

export default function AdminSlaSettings() {
  const { t } = useI18n();
  const [policies, setPolicies] = useState([]); const [depts, setDepts] = useState([]); const [error, setError] = useState('');
  const [newDept, setNewDept] = useState(''); const [newPrio, setNewPrio] = useState('MEDIUM');

  const load = useCallback(async () => {
    try { setPolicies((await slaAPI.list()).data.data || []); } catch (e) { setError(getErrorMessage(e, t)); }
  }, [t]);
  useEffect(() => { load(); departmentAPI.getActive().then(r => setDepts(r.data.data || [])).catch(() => {}); }, [load]);
  const nameOf = (id) => (id ? (depts.find(d => d.id === id)?.name || `#${id}`) : t('sla.global'));

  const add = async () => {
    setError('');
    try { await slaAPI.save({ departmentId: Number(newDept), priority: newPrio, resolutionHours: 72, warnBeforeHours: 8, escalationEnabled: true, active: true }); load(); }
    catch (e) { setError(getErrorMessage(e, t)); }
  };
  const remove = async (id) => { try { await slaAPI.remove(id); load(); } catch (e) { setError(getErrorMessage(e, t)); } };

  return (
    <Layout role="admin" title={t('sla.title')} subtitle={t('sla.sub')}>
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="card mb-3"><div className="table-responsive"><table className="table align-middle mb-0">
        <thead><tr><th>{t('rep.dept')}</th><th>{t('sla.priority')}</th><th>{t('sla.hours')}</th><th>{t('sla.warn')}</th><th>{t('sla.escalate')}</th><th>{t('sla.active')}</th><th></th></tr></thead>
        <tbody>{policies.map(p => <Row key={`${p.id}-${p.updatedAt}`} policy={p} deptName={nameOf(p.departmentId)} onSaved={load} onDeleted={remove} t={t} />)}</tbody>
      </table></div></div>
      <div className="glass p-3 d-flex flex-wrap gap-2 align-items-end">
        <div><label className="form-label small" htmlFor="nd">{t('rep.dept')}</label>
          <select id="nd" className="form-select" value={newDept} onChange={e => setNewDept(e.target.value)}>
            <option value="">—</option>{depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div><label className="form-label small" htmlFor="np">{t('sla.priority')}</label>
          <select id="np" className="form-select" value={newPrio} onChange={e => setNewPrio(e.target.value)}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select></div>
        <button type="button" className="btn btn-primary" disabled={!newDept} onClick={add}>{t('sla.add')}</button>
      </div>
    </Layout>
  );
}
