import React, { useCallback, useEffect, useState } from 'react';
import { categoryAPI } from '../../api';
import { useI18n } from '../../i18n/I18n';
import { getErrorMessage } from '../../utils/helpers';

/** Admin: list, add, rename-by-recreate-free toggle of the subcategories of one category. */
export default function SubcategoryManager({ categoryId }) {
  const { t } = useI18n();
  const [rows, setRows] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { const r = await categoryAPI.allSubcategories(categoryId); setRows(r.data.data || []); setError(''); }
    catch (e) { setError(getErrorMessage(e, t)); }
  }, [categoryId, t]);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (name.trim().length < 2) return;
    try { await categoryAPI.createSubcategory(categoryId, name.trim()); setName(''); load(); }
    catch (e) { setError(getErrorMessage(e, t)); }
  };
  const toggle = async (s) => {
    try { await categoryAPI.updateSubcategory(s.id, { active: !s.active }); load(); }
    catch (e) { setError(getErrorMessage(e, t)); }
  };

  return (
    <section className="mt-3" aria-labelledby="subcat-h">
      <h6 id="subcat-h" className="fw-bold">{t('sub.title')}</h6>
      {error && <div className="alert alert-danger py-1 small" role="alert">{error}</div>}
      {rows.length === 0 ? <p className="small text-muted">{t('sub.none')}</p> : (
        <ul className="list-group mb-2">
          {rows.map((s) => (
            <li key={s.id} className="list-group-item d-flex justify-content-between align-items-center py-1">
              <span className={s.active ? '' : 'text-muted text-decoration-line-through'}>{s.name}</span>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => toggle(s)}>{s.active ? t('sub.deactivate') : t('sub.activate')}</button>
            </li>))}
        </ul>)}
      <div className="input-group input-group-sm">
        <input className="form-control" value={name} maxLength={100} aria-label={t('sub.name')} placeholder={t('sub.name')}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className="btn btn-outline-primary" onClick={add} disabled={name.trim().length < 2}>{t('sub.add')}</button>
      </div>
    </section>
  );
}
