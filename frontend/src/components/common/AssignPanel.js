import React, { useEffect, useState } from 'react';
import { subAdminActionAPI } from '../../api';
import { useI18n } from '../../i18n/I18n';
import { getErrorMessage } from '../../utils/helpers';

/** Assignment within the department plus privacy-limited duplicate hints, for Sub Admins. */
export default function AssignPanel({ complaint, onChange }) {
  const { t } = useI18n();
  const [team, setTeam] = useState([]); const [pick, setPick] = useState('');
  const [dups, setDups] = useState([]); const [msg, setMsg] = useState(null);

  useEffect(() => {
    subAdminActionAPI.team().then(r => setTeam(r.data.data || [])).catch(() => {});
    subAdminActionAPI.similar(complaint.id).then(r => setDups(r.data.data || [])).catch(() => {});
  }, [complaint.id]);

  const assign = async () => {
    setMsg(null);
    try { const r = await subAdminActionAPI.assign(complaint.id, Number(pick)); onChange(r.data.data); setMsg({ ok: true, text: '✓' }); }
    catch (e) { setMsg({ ok: false, text: getErrorMessage(e, t) }); }
  };
  return (
    <div className="card mb-4">
      <div className="card-header"><i className="bi bi-person-check text-primary me-2"></i>{t('assign.title')}</div>
      <div className="card-body">
        <p className="small mb-2">{t('assign.to')}: <strong>{complaint.assignedToName || t('assign.none')}</strong></p>
        <select className="form-select mb-2" aria-label={t('assign.pick')} value={pick} onChange={e => setPick(e.target.value)}>
          <option value="">{t('assign.pick')}</option>{team.map(m => <option key={m.id} value={m.id}>{m.fullName}</option>)}</select>
        <button type="button" className="btn btn-primary btn-sm" disabled={!pick} onClick={assign}>{t('assign.btn')}</button>
        {msg && <span className={`ms-2 small text-${msg.ok ? 'success' : 'danger'}`} role="status">{msg.text}</span>}
        <hr />
        <div className="small fw-semibold mb-1">{t('assign.dups')}</div>
        {complaint.duplicateOfId && <div className="small text-warning mb-1"><i className="bi bi-exclamation-triangle me-1"></i>#{complaint.duplicateOfId}</div>}
        {dups.length === 0 ? <div className="small text-muted">{t('assign.noDups')}</div> : (
          <ul className="list-unstyled small mb-0">{dups.map(d => <li key={d.referenceNumber}>{d.referenceNumber} · {d.title} · {Math.round(d.score * 100)}%</li>)}</ul>)}
      </div>
    </div>
  );
}
