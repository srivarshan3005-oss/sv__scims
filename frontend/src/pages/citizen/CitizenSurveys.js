import React, { useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { surveyAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

function Take({ id, onDone, onBack }) {
  const { t } = useI18n();
  const [survey, setSurvey] = useState(null);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { surveyAPI.get(id).then(r => setSurvey(r.data.data)).catch(e => setError(getErrorMessage(e, t))); }, [id, t]);
  const set = (qid, patch) => setAnswers(a => ({ ...a, [qid]: { ...(a[qid] || {}), ...patch } }));

  const submit = async (e) => {
    e.preventDefault();
    for (const q of survey.questions) {
      const a = answers[q.id] || {};
      const has = q.type === 'RATING' ? a.rating : q.type === 'CHOICE' ? a.choice : (a.text || '').trim();
      if (q.required && !has) { setError(t('sv.needAnswer', { n: q.order })); return; }
    }
    const payload = survey.questions.filter(q => {
      const a = answers[q.id] || {};
      return q.type === 'RATING' ? a.rating : q.type === 'CHOICE' ? a.choice : (a.text || '').trim();
    }).map(q => ({ questionId: q.id, ...answers[q.id] }));
    setBusy(true); setError('');
    try { await surveyAPI.submit(id, payload); onDone(); }
    catch (err) { setError(getErrorMessage(err, t)); }
    finally { setBusy(false); }
  };

  if (!survey) return error ? <div className="alert alert-danger" role="alert">{error}</div> : <div role="status">{t('common.loading')}</div>;
  if (survey.answered) return <div className="alert alert-info">{t('sv.already')} <button type="button" className="btn btn-link p-0" onClick={onBack}>{t('common.back')}</button></div>;
  return (
    <form onSubmit={submit} className="card">
      <div className="card-header">{survey.title}</div>
      <div className="card-body">
        {survey.description && <p style={{ whiteSpace: 'pre-wrap' }}>{survey.description}</p>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {survey.questions.map(q => (
          <fieldset key={q.id} className="mb-4">
            <legend className="h6">{q.order}. {q.text}{q.required && <span className="text-danger"> *</span>}</legend>
            {q.type === 'RATING' && (
              <div role="radiogroup" aria-label={q.text}>
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" role="radio" aria-checked={(answers[q.id] || {}).rating === n} aria-label={t('sv.stars', { n })}
                    className="btn btn-link p-0 me-1" style={{ fontSize: '1.6rem', color: n <= ((answers[q.id] || {}).rating || 0) ? 'var(--warning)' : 'var(--fg-muted)' }}
                    onClick={() => set(q.id, { rating: n })}><i className={`bi ${n <= ((answers[q.id] || {}).rating || 0) ? 'bi-star-fill' : 'bi-star'}`} aria-hidden="true"></i></button>
                ))}
              </div>
            )}
            {q.type === 'CHOICE' && q.choices.map(c => (
              <div className="form-check" key={c}>
                <input className="form-check-input" type="radio" name={`q${q.id}`} id={`q${q.id}-${c}`} checked={(answers[q.id] || {}).choice === c} onChange={() => set(q.id, { choice: c })} />
                <label className="form-check-label" htmlFor={`q${q.id}-${c}`}>{c}</label>
              </div>
            ))}
            {q.type === 'TEXT' && <textarea className="form-control" rows={3} maxLength={1000} value={(answers[q.id] || {}).text || ''} onChange={e => set(q.id, { text: e.target.value })} aria-label={q.text} />}
          </fieldset>
        ))}
        <div className="d-flex gap-2">
          <button className="btn btn-primary" disabled={busy}>{t('sv.submit')}</button>
          <button type="button" className="btn btn-outline-secondary" onClick={onBack}>{t('common.cancel')}</button>
        </div>
      </div>
    </form>
  );
}

export default function CitizenSurveys() {
  const { t } = useI18n();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [taking, setTaking] = useState(null);
  const [thanks, setThanks] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    surveyAPI.open().then(r => setItems(r.data.data || [])).catch(e => setError(getErrorMessage(e, t))).finally(() => setLoading(false));
  }, [t]);
  useEffect(() => { load(); }, [load]);

  return (
    <Layout role="citizen" title={t('sv.citizenTitle')} subtitle={t('sv.citizenSub')}>
      {thanks && <div className="alert alert-success" role="status">{t('sv.thanks')}</div>}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {taking ? <Take id={taking} onBack={() => setTaking(null)} onDone={() => { setTaking(null); setThanks(true); load(); }} /> : loading ? <div role="status">{t('common.loading')}</div> : items.length === 0 ? (
        <div className="card"><div className="card-body text-center text-muted py-5"><i className="bi bi-chat-square-text fs-1" aria-hidden="true"></i><p className="mb-0 mt-2">{t('sv.noneOpen')}</p></div></div>
      ) : (
        <div className="row g-3">
          {items.map(s => (
            <div className="col-md-6" key={s.id}>
              <div className="card h-100"><div className="card-body">
                <h2 className="h6">{s.title}</h2>
                {s.description && <p className="small text-muted">{s.description}</p>}
                {s.answered ? <span className="badge text-bg-success">{t('sv.answered')}</span>
                  : <button type="button" className="btn btn-sm btn-primary" onClick={() => { setThanks(false); setTaking(s.id); }}>{t('sv.take')}</button>}
              </div></div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
