import React, { useCallback, useEffect, useState } from 'react';
import { filterAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

/**
 * Saved complaint filters stored in the database per user (never shared with other users).
 * `current` is the page's filter object (flat, scalar values). `onApply(filter)` replaces the page's filters.
 */
export default function SavedFilters({ scope, current, onApply }) {
  const { t } = useI18n();
  const [items, setItems] = useState([]);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    filterAPI.list(scope).then(r => setItems(r.data.data || [])).catch(() => setItems([]));
  }, [scope]);
  useEffect(() => { load(); }, [load]);

  const active = Object.fromEntries(Object.entries(current || {}).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false));
  const canSave = name.trim().length > 0 && Object.keys(active).length > 0;

  const save = async () => {
    setBusy(true); setMsg(null);
    try { await filterAPI.save(scope, name.trim(), active); setName(''); setMsg({ ok: true, text: t('sf.saved') }); load(); }
    catch (e) { setMsg({ ok: false, text: getErrorMessage(e, t) }); }
    finally { setBusy(false); }
  };
  const remove = async (id) => {
    try { await filterAPI.remove(id); load(); } catch (e) { setMsg({ ok: false, text: getErrorMessage(e, t) }); }
  };

  return (
    <details className="saved-filters mb-3">
      <summary className="small fw-semibold"><i className="bi bi-bookmark-star me-1" aria-hidden="true"></i>{t('sf.title')} ({items.length})</summary>
      <div className="mt-2">
        {items.length === 0 && <div className="small text-muted mb-2">{t('sf.none')}</div>}
        <ul className="list-unstyled mb-2">
          {items.map(f => (
            <li key={f.id} className="d-flex align-items-center gap-2 mb-1">
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onApply(f.filter)}>{f.name}</button>
              <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => remove(f.id)} aria-label={t('sf.delete', { name: f.name })}>
                <i className="bi bi-trash" aria-hidden="true"></i>
              </button>
            </li>
          ))}
        </ul>
        <div className="input-group input-group-sm" style={{ maxWidth: 360 }}>
          <input className="form-control" value={name} maxLength={60} onChange={e => setName(e.target.value)}
            placeholder={t('sf.namePh')} aria-label={t('sf.namePh')} />
          <button type="button" className="btn btn-outline-secondary" disabled={!canSave || busy} onClick={save}>{t('sf.save')}</button>
        </div>
        {!canSave && name.trim() && <div className="form-text">{t('sf.needFilter')}</div>}
        {msg && <div className={`small mt-1 ${msg.ok ? 'text-success' : 'text-danger'}`} role="status">{msg.text}</div>}
      </div>
    </details>
  );
}
