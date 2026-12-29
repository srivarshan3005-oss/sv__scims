import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { invitationAPI, departmentAPI } from '../../api';
import { useI18n } from '../../i18n/I18n';
import { getErrorMessage, formatDate } from '../../utils/helpers';

/** Super Admin: invite an Admin or a department Sub Admin. The role and department are decided here, on the server. */
export default function AdminInvitations() {
  const { t } = useI18n();
  const [list, setList] = useState([]);
  const [depts, setDepts] = useState([]);
  const [form, setForm] = useState({ role: 'SUB_ADMIN', departmentId: '', email: '' });
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [i, d] = await Promise.all([invitationAPI.list(), departmentAPI.getActive()]);
      setList(i.data.data || []); setDepts(d.data.data || []);
    } catch (e) { setError(getErrorMessage(e, t)); }
  }, [t]);
  useEffect(() => { load(); }, [load]);

  const link = created ? `${window.location.origin}${process.env.PUBLIC_URL || ''}/${created.role === 'ROLE_ADMIN' ? 'admin' : 'subadmin'}/enroll?token=${created.token}` : '';

  const create = async (e) => {
    e.preventDefault();
    if (form.role === 'SUB_ADMIN' && !form.departmentId) { setError(t('inv.deptReq')); return; }
    setBusy(true); setError(''); setCreated(null);
    try {
      const r = await invitationAPI.create({ role: form.role, departmentId: form.role === 'SUB_ADMIN' ? Number(form.departmentId) : null, email: form.email.trim() || null });
      setCreated(r.data.data); setForm((f) => ({ ...f, email: '' })); load();
    } catch (err) { setError(getErrorMessage(err, t)); }
    finally { setBusy(false); }
  };

  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch (e) { /* link is visible */ } };
  const revoke = async (id) => { try { await invitationAPI.revoke(id); load(); } catch (err) { setError(getErrorMessage(err, t)); } };

  return (
    <Layout role="admin" title={t('inv.title')} subtitle={t('inv.sub')}>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="card mb-3"><div className="card-body">
        <form onSubmit={create} noValidate className="row g-3 align-items-end">
          <div className="col-md-3"><label className="form-label" htmlFor="inv-role">{t('inv.role')}</label>
            <select id="inv-role" className="form-select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="SUB_ADMIN">{t('portal.subadmin')}</option><option value="ADMIN">{t('portal.admin')}</option></select></div>
          {form.role === 'SUB_ADMIN' && (
            <div className="col-md-3"><label className="form-label" htmlFor="inv-dept">{t('inv.department')}</label>
              <select id="inv-dept" className="form-select" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                <option value="">{t('inv.selectDept')}</option>{depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          )}
          <div className="col-md-4"><label className="form-label" htmlFor="inv-email">{t('inv.email')}</label>
            <input id="inv-email" type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="col-md-2"><button className="btn btn-primary w-100" type="submit" disabled={busy}>{t('inv.create')}</button></div>
        </form>
        <div className="form-text mt-2">{t('inv.help')}</div>
      </div></div>

      {created && (
        <div className="alert alert-success" role="status">
          <div className="fw-semibold mb-1">{t('inv.created')}</div>
          <div className="small mb-2">{t('inv.once')}{created.emailed ? ` ${t('inv.emailed')}` : ''}</div>
          <div className="input-group input-group-sm">
            <input className="form-control" readOnly value={link} aria-label={t('inv.link')} onFocus={(e) => e.target.select()} />
            <button className="btn btn-outline-secondary" type="button" onClick={copy}>{copied ? t('nav.copied') : t('nav.copy')}</button>
          </div>
        </div>
      )}

      <div className="card"><div className="table-responsive">
        <table className="table align-middle mb-0">
          <caption className="visually-hidden">{t('inv.title')}</caption>
          <thead><tr><th scope="col">{t('inv.role')}</th><th scope="col">{t('inv.department')}</th><th scope="col">{t('inv.email')}</th><th scope="col">{t('inv.expires')}</th><th scope="col">{t('inv.status')}</th><th scope="col"></th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={6} className="text-muted text-center py-3">{t('inv.none')}</td></tr>}
            {list.map((i) => (
              <tr key={i.id}>
                <td>{t(i.role === 'ROLE_ADMIN' ? 'portal.admin' : 'portal.subadmin')}</td><td>{i.departmentName || '—'}</td><td>{i.invitedEmail || '—'}</td>
                <td>{formatDate(i.expiresAt)}</td><td><span className={`badge ${i.status === 'ACTIVE' ? 'bg-success' : 'bg-secondary'}`}>{t(`inv.st.${i.status}`)}</span></td>
                <td className="text-end">{i.status === 'ACTIVE' && <button className="btn btn-sm btn-outline-danger" onClick={() => revoke(i.id)}>{t('inv.revoke')}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></div>
    </Layout>
  );
}
