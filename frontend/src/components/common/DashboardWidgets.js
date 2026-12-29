import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { layoutAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

/**
 * Persisted dashboard layout (order + hidden widgets) stored per user in the database.
 * `defaults` is the ordered list of widget ids a page offers; unknown saved ids are ignored and
 * widgets added later appear at the end, so old saved layouts never break a newer dashboard.
 */
export function useDashboardLayout(defaults) {
  const [saved, setSaved] = useState({ order: [], hidden: [] });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    layoutAPI.get().then(r => setSaved(r.data.data || { order: [], hidden: [] })).catch(() => {}).finally(() => setLoaded(true));
  }, []);
  const order = useMemo(() => {
    const known = saved.order.filter(id => defaults.includes(id));
    return [...known, ...defaults.filter(id => !known.includes(id))];
  }, [saved, defaults]);
  const hidden = useMemo(() => saved.hidden.filter(id => defaults.includes(id)), [saved, defaults]);
  const visible = useMemo(() => order.filter(id => !hidden.includes(id)), [order, hidden]);
  return { order, hidden, visible, loaded, setSaved };
}

export function WidgetCustomizer({ order, hidden, labels, onSaved }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [draftOrder, setDraftOrder] = useState(order);
  const [draftHidden, setDraftHidden] = useState(hidden);
  const [msg, setMsg] = useState(null);

  useEffect(() => { if (!open) { setDraftOrder(order); setDraftHidden(hidden); } }, [order, hidden, open]);

  const move = useCallback((id, dir) => setDraftOrder(o => {
    const i = o.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= o.length) return o;
    const n = [...o]; [n[i], n[j]] = [n[j], n[i]]; return n;
  }), []);
  const toggle = (id) => setDraftHidden(h => (h.includes(id) ? h.filter(x => x !== id) : [...h, id]));

  const save = async () => {
    try { const r = await layoutAPI.save({ order: draftOrder, hidden: draftHidden }); onSaved(r.data.data); setMsg({ ok: true, text: t('dw.saved') }); setOpen(false); }
    catch (e) { setMsg({ ok: false, text: getErrorMessage(e, t) }); }
  };
  const reset = async () => {
    try { await layoutAPI.reset(); onSaved({ order: [], hidden: [] }); setMsg({ ok: true, text: t('dw.resetDone') }); setOpen(false); }
    catch (e) { setMsg({ ok: false, text: getErrorMessage(e, t) }); }
  };

  return (
    <div className="mb-3 text-end">
      <button type="button" className="btn btn-sm btn-outline-secondary" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <i className="bi bi-layout-text-window-reverse me-1" aria-hidden="true"></i>{t('dw.customise')}
      </button>
      {msg && !open && <span className={`small ms-2 ${msg.ok ? 'text-success' : 'text-danger'}`} role="status">{msg.text}</span>}
      {open && (
        <div className="card mt-2 text-start">
          <div className="card-body">
            <p className="small text-muted mb-2">{t('dw.help')}</p>
            <ul className="list-unstyled mb-2">
              {draftOrder.map((id, i) => (
                <li key={id} className="d-flex align-items-center gap-2 mb-1">
                  <input type="checkbox" className="form-check-input mt-0" id={`dw-${id}`} checked={!draftHidden.includes(id)} onChange={() => toggle(id)} />
                  <label htmlFor={`dw-${id}`} className="flex-grow-1 mb-0">{t(labels[id] || id)}</label>
                  <button type="button" className="btn btn-sm btn-light" disabled={i === 0} onClick={() => move(id, -1)} aria-label={t('dw.up', { name: t(labels[id] || id) })}><i className="bi bi-arrow-up" aria-hidden="true"></i></button>
                  <button type="button" className="btn btn-sm btn-light" disabled={i === draftOrder.length - 1} onClick={() => move(id, 1)} aria-label={t('dw.down', { name: t(labels[id] || id) })}><i className="bi bi-arrow-down" aria-hidden="true"></i></button>
                </li>
              ))}
            </ul>
            {msg && !msg.ok && <div className="text-danger small mb-2" role="alert">{msg.text}</div>}
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-sm btn-primary" onClick={save}>{t('common.save')}</button>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={reset}>{t('dw.reset')}</button>
              <button type="button" className="btn btn-sm btn-link" onClick={() => setOpen(false)}>{t('common.cancel')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
