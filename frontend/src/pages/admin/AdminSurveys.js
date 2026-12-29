import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { surveyAPI } from '../../api';
import { getErrorMessage, formatDate } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

const blankQ = () => ({ text: '', type: 'RATING', choicesText: '', required: true });

function Results({ id, onClose }) {
  const { t } = useI18n();
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { surveyAPI.results(id).then(r => setRes(r.data.data)).catch(e => setErr(getErrorMessage(e, t))); }, [id, t]);
  if (err) return <div className="alert alert-danger" role="alert">{err}</div>;
  if (!res) return <div role="status">{t('common.loading')}</div>;
  return (
    <div className="card mb-4">
      <div className="card-header d-flex justify-content-between">
        <span>{t('sv.results', { title: res.title })} · {t('sv.responses', { n: res.responses })}</span>
        <button type="button" className="btn-close" aria-label={t('common.close')} onClick={onClose}></button>
      </div>
      <div className="card-body">
        {res.questions.map(q => {
          const max = Math.max(1, ...Object.values(q.distribution || {}));
          return (
            <div key={q.id} className="mb-4">
              <div className="fw-semibold">{q.text}</div>
              <div className="small text-muted mb-1">{t('sv.answers', { n: q.answers })}{q.average != null && ` · ${t('sv.average', { v: q.average })}`}</div>
              {q.type === 'TEXT' ? (
                q.texts.length === 0 ? <div className="text-muted small">{t('sv.noText')}</div> :
                  <ul className="small">{q.texts.map((x, i) => <li key={i} style={{ whiteSpace: 'pre-wrap' }}>{x}</li>)}</ul>
              ) : Object.entries(q.distribution).map(([k, v]) => (
                <div key={k} className="d-flex align-items-center gap-2 mb-1">
                  <div style={{ width: 140 }} className="small text-truncate" title={k}>{k}</div>
                  <div className="progress flex-grow-1" style={{ height: 14 }} role="img" aria-label={`${k}: ${v}`}>
                    <div className="progress-bar" style={{ width: `${(v / max) * 100}%` }}></div>
                  </div>
                  <div className="small" style={{ width: 30 }}>{v}</div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminSurveys() {
  const { t } = useI18n();
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [qs, setQs] = useState([blankQ()]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [viewId, setViewId] = useState(null);

  const load = useCallback(() => { surveyAPI.adminList().then(r => setItems(r.data.data || [])).catch(e => setMsg({ ok: false, text: getErrorMessage(e, t) })); }, [t]);
  useEffect(() => { load(); }, [load]);

  const setQ = (i, patch) => setQs(list => list.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const create = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await surveyAPI.create({
        title, description: description || null, closesAt: closesAt || null,
        questions: qs.map(q => ({ text: q.text, type: q.type, required: q.required, choices: q.type === 'CHOICE' ? q.choicesText.split('\n') : null })),
      });
      setTitle(''); setDescription(''); setClosesAt(''); setQs([blankQ()]); setMsg({ ok: true, text: t('sv.created') }); load();
    } catch (err) { setMsg({ ok: false, text: getErrorMessage(err, t) }); }
    finally { setBusy(false); }
  };
  const act = async (fn) => { setMsg(null); try { await fn(); load(); } catch (err) { setMsg({ ok: false, text: getErrorMessage(err, t) }); } };

  return (
    <Layout role="admin" title={t('sv.title')} subtitle={t('sv.subtitle')}>
      {msg && <div className={`alert alert-${msg.ok ? 'success' : 'danger'}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div>}
      {viewId && <Results id={viewId} onClose={() => setViewId(null)} />}

      <div className="card mb-4">
        <div className="card-header">{t('sv.new')}</div>
        <div className="card-body">
          <form onSubmit={create} className="row g-3">
            <div className="col-md-8"><label className="form-label" htmlFor="sv-title">{t('sv.f.title')}</label>
              <input id="sv-title" className="form-control" required minLength={3} maxLength={150} value={title} onChange={e => setTitle(e.target.value)} /></div>
            <div className="col-md-4"><label className="form-label" htmlFor="sv-close">{t('sv.f.closes')}</label>
              <input id="sv-close" type="datetime-local" className="form-control" value={closesAt} onChange={e => setClosesAt(e.target.value)} /></div>
            <div className="col-12"><label className="form-label" htmlFor="sv-desc">{t('sv.f.desc')}</label>
              <textarea id="sv-desc" className="form-control" rows={2} maxLength={2000} value={description} onChange={e => setDescription(e.target.value)} /></div>
            {qs.map((q, i) => (
              <fieldset key={i} className="col-12 border rounded p-3">
                <legend className="small float-none w-auto px-2">{t('sv.question', { n: i + 1 })}</legend>
                <div className="row g-2">
                  <div className="col-md-7"><input className="form-control" required minLength={3} maxLength={300} value={q.text} onChange={e => setQ(i, { text: e.target.value })} aria-label={t('sv.f.qtext')} placeholder={t('sv.f.qtext')} /></div>
                  <div className="col-md-3"><select className="form-select" value={q.type} onChange={e => setQ(i, { type: e.target.value })} aria-label={t('sv.f.qtype')}>
                    {['RATING', 'CHOICE', 'TEXT'].map(x => <option key={x} value={x}>{t(`sv.type.${x}`)}</option>)}</select></div>
                  <div className="col-md-2 d-flex align-items-center gap-2">
                    <div className="form-check mb-0"><input id={`rq-${i}`} type="checkbox" className="form-check-input" checked={q.required} onChange={e => setQ(i, { required: e.target.checked })} />
                      <label htmlFor={`rq-${i}`} className="form-check-label small">{t('sv.required')}</label></div>
                    {qs.length > 1 && <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => setQs(l => l.filter((_, j) => j !== i))} aria-label={t('sv.removeQ', { n: i + 1 })}><i className="bi bi-x-lg" aria-hidden="true"></i></button>}
                  </div>
                  {q.type === 'CHOICE' && (
                    <div className="col-12"><textarea className="form-control" rows={3} value={q.choicesText} onChange={e => setQ(i, { choicesText: e.target.value })} placeholder={t('sv.f.choices')} aria-label={t('sv.f.choices')} /></div>
                  )}
                </div>
              </fieldset>
            ))}
            <div className="col-12 d-flex gap-2">
              <button type="button" className="btn btn-outline-secondary" disabled={qs.length >= 10} onClick={() => setQs(l => [...l, blankQ()])}>{t('sv.addQ')}</button>
              <button className="btn btn-primary" disabled={busy}>{t('sv.create')}</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">{t('sv.all')}</div>
        {items.length === 0 ? <div className="card-body text-muted">{t('sv.none')}</div> : (
          <ul className="list-group list-group-flush">
            {items.map(s => (
              <li key={s.id} className="list-group-item d-flex flex-wrap justify-content-between gap-2">
                <div>
                  <strong>{s.title}</strong> <span className="badge text-bg-light">{t(`sv.status.${s.status}`)}</span>
                  <div className="small text-muted">{t('sv.responses', { n: s.responseCount })}{s.closesAt && ` · ${t('sv.closesOn', { d: formatDate(s.closesAt) })}`}</div>
                </div>
                <div className="d-flex gap-2 align-items-start">
                  {s.status === 'DRAFT' && <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => act(() => surveyAPI.setStatus(s.id, 'OPEN'))}>{t('sv.open')}</button>}
                  {s.status === 'OPEN' && <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => act(() => surveyAPI.setStatus(s.id, 'CLOSED'))}>{t('sv.close')}</button>}
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setViewId(s.id)}>{t('sv.viewResults')}</button>
                  {s.status === 'DRAFT' && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => { if (window.confirm(t('sv.confirmDelete'))) act(() => surveyAPI.remove(s.id)); }}>{t('common.delete')}</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}
