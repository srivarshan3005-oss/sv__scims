import React, { useState } from 'react';
import Layout from '../../components/common/Layout';
import { retentionAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

export default function AdminRetention() {
  const { t } = useI18n();
  const [days, setDays] = useState(365);
  const [preview, setPreview] = useState(null);
  const [restoreId, setRestoreId] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn, okText) => {
    setBusy(true); setMsg(null);
    try { const r = await fn(); if (okText) setMsg({ ok: true, text: okText(r) }); return r; }
    catch (e) { setMsg({ ok: false, text: getErrorMessage(e, t) }); return null; }
    finally { setBusy(false); }
  };
  const doPreview = async () => { setConfirm(false); const r = await run(() => retentionAPI.preview(days)); if (r) setPreview(r.data.data); };
  const doArchive = async () => {
    const r = await run(() => retentionAPI.archive(days), x => t('ret.done', { n: x.data.data.archived }));
    if (r) { setPreview(null); setConfirm(false); }
  };

  return (
    <Layout role="admin" title={t('ret.title')} subtitle={t('ret.subtitle')}>
      {msg && <div className={`alert alert-${msg.ok ? 'success' : 'danger'}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div>}
      <div className="alert alert-info small"><i className="bi bi-info-circle me-1" aria-hidden="true"></i>{t('ret.explain')}</div>
      <div className="card mb-4">
        <div className="card-header">{t('ret.archiveTitle')}</div>
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-md-4">
              <label className="form-label" htmlFor="ret-days">{t('ret.days')}</label>
              <input id="ret-days" type="number" className="form-control" min={90} max={3650} value={days} onChange={e => { setDays(Number(e.target.value)); setPreview(null); setConfirm(false); }} />
              <div className="form-text">{t('ret.min')}</div>
            </div>
            <div className="col-auto"><button type="button" className="btn btn-outline-primary" disabled={busy || days < 90} onClick={doPreview}>{t('ret.preview')}</button></div>
          </div>
          {preview && (
            <div className="mt-3" role="status">
              <p className="mb-2">{t('ret.eligible', { n: preview.eligible, d: preview.olderThanDays })}</p>
              {preview.eligible > 0 && (
                <>
                  <div className="form-check mb-2">
                    <input id="ret-confirm" className="form-check-input" type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} />
                    <label htmlFor="ret-confirm" className="form-check-label">{t('ret.confirm')}</label>
                  </div>
                  <button type="button" className="btn btn-warning" disabled={!confirm || busy} onClick={doArchive}>{t('ret.archive', { n: preview.eligible })}</button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="card">
        <div className="card-header">{t('ret.restoreTitle')}</div>
        <div className="card-body">
          <p className="small text-muted">{t('ret.restoreHelp')}</p>
          <div className="input-group" style={{ maxWidth: 360 }}>
            <input type="number" min={1} className="form-control" value={restoreId} onChange={e => setRestoreId(e.target.value)} placeholder={t('ret.restoreId')} aria-label={t('ret.restoreId')} />
            <button type="button" className="btn btn-outline-secondary" disabled={!restoreId || busy}
              onClick={() => run(() => retentionAPI.restore(restoreId), () => t('ret.restored'))}>{t('ret.restore')}</button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
