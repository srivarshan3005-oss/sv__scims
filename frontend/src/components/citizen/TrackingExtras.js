import React, { useState } from 'react';
import { citizenActionAPI } from '../../api';
import { formatDate, getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

/** Reference number, SLA due date, and the citizen's confirm / reopen / feedback actions. */
export default function TrackingExtras({ complaint, onChange }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [reason, setReason] = useState('');
  const [rating, setRating] = useState(complaint.feedbackRating || 0);
  const [comment, setComment] = useState(complaint.feedbackComment || '');

  const run = async (fn, okText) => {
    setBusy(true); setMsg(null);
    try { const res = await fn(); onChange(res.data.data); setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: getErrorMessage(e, t) }); }
    finally { setBusy(false); }
  };

  const resolved = complaint.status === 'RESOLVED';
  const done = resolved || complaint.status === 'CLOSED';

  return (
    <div className="card mb-4">
      <div className="card-header"><i className="bi bi-hash text-primary me-2"></i>{complaint.referenceNumber}</div>
      <div className="card-body">
        {complaint.slaDueAt && (
          <p className="mb-2 small">
            {t('l.target-resolution')} <strong>{formatDate(complaint.slaDueAt)}</strong>{' '}
            {complaint.overdue && <span className="badge text-bg-danger ms-1">{t('l.overdue')}</span>}
            {complaint.escalationLevel > 0 && <span className="badge text-bg-warning ms-1">{t('l.escalated')}</span>}
          </p>
        )}
        {msg && <div className={`alert alert-${msg.ok ? 'success' : 'danger'} py-2`} role="status">{msg.text}</div>}

        {resolved && (
          <button type="button" className="btn btn-primary btn-sm mb-3" disabled={busy}
            onClick={() => run(() => citizenActionAPI.confirm(complaint.id), t('l.thank-you-for-confirming'))}>
            <i className="bi bi-check2-circle me-1"></i>{t('l.confirm-it-is-fixed')}
          </button>
        )}

        {done && (
          <>
            <label className="form-label small" htmlFor="reopenReason">{t('l.not-fixed-tell-us-why')}</label>
            <textarea id="reopenReason" className="form-control mb-2" rows={2} maxLength={500} value={reason}
              onChange={e => setReason(e.target.value)} />
            <button type="button" className="btn btn-outline-primary btn-sm mb-3" disabled={busy || !reason.trim()}
              onClick={() => run(() => citizenActionAPI.reopen(complaint.id, reason), t('l.complaint-reopened'))}>
              <i className="bi bi-arrow-counterclockwise me-1"></i>{t('l.reopen')}
            </button>

            <div className="small mb-1">{t('l.how-did-we-do')}</div>
            <div className="mb-2" role="radiogroup" aria-label={t('l.rating')}>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  className="btn btn-link p-0 me-1" style={{ fontSize: '1.4rem', color: n <= rating ? 'var(--warning)' : 'var(--fg-muted)' }}
                  onClick={() => setRating(n)}><i className={`bi ${n <= rating ? 'bi-star-fill' : 'bi-star'}`}></i></button>
              ))}
            </div>
            <textarea className="form-control mb-2" rows={2} maxLength={1000} placeholder={t('l.optional-comment')} aria-label={t('l.feedback-comment')}
              value={comment} onChange={e => setComment(e.target.value)} />
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy || rating < 1}
              onClick={() => run(() => citizenActionAPI.feedback(complaint.id, rating, comment), t('l.feedback-saved'))}>
              {t('l.send-feedback')}
            </button>
          </>
        )}
        {!done && <p className="text-muted small mb-0">{t('l.you-can-confirm-reopen-or-rate-this-complaint-on')}</p>}
      </div>
    </div>
  );
}
