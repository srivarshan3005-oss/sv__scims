import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { announcementAPI } from '../../api';
import { getErrorMessage, formatDate } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

const EMPTY = { title: '', body: '', severity: 'INFO', audience: 'ALL', publishAt: '', expiresAt: '' };
const toLocalInput = (v) => (v ? String(v).slice(0, 16) : '');

export default function AdminAnnouncements() {
  const { t } = useI18n();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    announcementAPI.adminList().then(r => setItems(r.data.data || [])).catch(e => setMsg({ ok: false, text: getErrorMessage(e, t) })).finally(() => setLoading(false));
  }, [t]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));
  const payload = () => ({ ...form, publishAt: form.publishAt || null, expiresAt: form.expiresAt || null });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      if (editId) await announcementAPI.update(editId, payload()); else await announcementAPI.create(payload());
      setForm(EMPTY); setEditId(null); setMsg({ ok: true, text: t('ann.saved') }); load();
    } catch (err) { setMsg({ ok: false, text: getErrorMessage(err, t) }); }
    finally { setBusy(false); }
  };
  const act = async (fn) => {
    setMsg(null);
    try { await fn(); load(); } catch (err) { setMsg({ ok: false, text: getErrorMessage(err, t) }); }
  };
  const edit = (a) => {
    setEditId(a.id);
    setForm({ title: a.title, body: a.body, severity: a.severity, audience: a.audience, publishAt: toLocalInput(a.publishAt), expiresAt: toLocalInput(a.expiresAt) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Layout role="admin" title={t('ann.title')} subtitle={t('ann.subtitle')}>
      {msg && <div className={`alert alert-${msg.ok ? 'success' : 'danger'}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div>}
      <div className="card mb-4">
        <div className="card-header">{editId ? t('ann.edit') : t('ann.new')}</div>
        <div className="card-body">
          <form onSubmit={submit} className="row g-3">
            <div className="col-12">
              <label className="form-label" htmlFor="an-title">{t('ann.f.title')}</label>
              <input id="an-title" className="form-control" required minLength={3} maxLength={150} value={form.title} onChange={set('title')} />
            </div>
            <div className="col-12">
              <label className="form-label" htmlFor="an-body">{t('ann.f.body')}</label>
              <textarea id="an-body" className="form-control" rows={4} required minLength={3} maxLength={4000} value={form.body} onChange={set('body')} />
              <div className="form-text">{t('ann.f.plain')}</div>
            </div>
            <div className="col-md-3"><label className="form-label" htmlFor="an-sev">{t('ann.f.severity')}</label>
              <select id="an-sev" className="form-select" value={form.severity} onChange={set('severity')}>
                {['INFO', 'WARNING', 'URGENT'].map(s => <option key={s} value={s}>{t(`ann.sev.${s}`)}</option>)}</select></div>
            <div className="col-md-3"><label className="form-label" htmlFor="an-aud">{t('ann.f.audience')}</label>
              <select id="an-aud" className="form-select" value={form.audience} onChange={set('audience')}>
                {['ALL', 'CITIZENS', 'STAFF'].map(s => <option key={s} value={s}>{t(`ann.aud.${s}`)}</option>)}</select></div>
            <div className="col-md-3"><label className="form-label" htmlFor="an-from">{t('ann.f.publishAt')}</label>
              <input id="an-from" type="datetime-local" className="form-control" value={form.publishAt} onChange={set('publishAt')} /></div>
            <div className="col-md-3"><label className="form-label" htmlFor="an-to">{t('ann.f.expiresAt')}</label>
              <input id="an-to" type="datetime-local" className="form-control" value={form.expiresAt} onChange={set('expiresAt')} /></div>
            <div className="col-12 d-flex gap-2">
              <button className="btn btn-primary" disabled={busy}>{editId ? t('common.save') : t('ann.create')}</button>
              {editId && <button type="button" className="btn btn-outline-secondary" onClick={() => { setEditId(null); setForm(EMPTY); }}>{t('common.cancel')}</button>}
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">{t('ann.all')}</div>
        {loading ? <div className="card-body" role="status">{t('common.loading')}</div> : items.length === 0 ? <div className="card-body text-muted">{t('ann.none')}</div> : (
          <ul className="list-group list-group-flush">
            {items.map(a => (
              <li key={a.id} className="list-group-item">
                <div className="d-flex flex-wrap justify-content-between gap-2">
                  <div>
                    <strong>{a.title}</strong>{' '}
                    <span className={`badge ${a.published ? 'text-bg-success' : 'text-bg-secondary'}`}>{a.published ? t('ann.published') : t('ann.draft')}</span>{' '}
                    <span className="badge text-bg-light">{t(`ann.sev.${a.severity}`)}</span>{' '}
                    <span className="badge text-bg-light">{t(`ann.aud.${a.audience}`)}</span>
                    <div className="small text-muted">{t('ann.window', { from: a.publishAt ? formatDate(a.publishAt) : t('ann.now'), to: a.expiresAt ? formatDate(a.expiresAt) : t('ann.never') })}</div>
                    <div style={{ whiteSpace: 'pre-wrap' }} className="small mt-1">{a.body}</div>
                  </div>
                  <div className="d-flex gap-2 align-items-start flex-wrap">
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => act(() => announcementAPI.publish(a.id, !a.published))}>{a.published ? t('ann.unpublish') : t('ann.publish')}</button>
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => edit(a)}>{t('common.edit')}</button>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => { if (window.confirm(t('ann.confirmDelete'))) act(() => announcementAPI.remove(a.id)); }}>{t('common.delete')}</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}
