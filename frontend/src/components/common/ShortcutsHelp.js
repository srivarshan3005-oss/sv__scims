import React, { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/I18n';

export const SHORTCUTS = [
  { keys: 'g d', label: 'kb.dashboard', roles: ['admin', 'subadmin', 'citizen'] },
  { keys: 'g c', label: 'kb.complaints', roles: ['admin', 'subadmin', 'citizen'] },
  { keys: 'g n', label: 'kb.newComplaint', roles: ['citizen'] },
  { keys: 'g m', label: 'kb.map', roles: ['admin', 'subadmin'] },
  { keys: 'g r', label: 'kb.reports', roles: ['admin', 'subadmin'] },
  { keys: 'g s', label: 'kb.settings', roles: ['admin', 'subadmin', 'citizen'] },
  { keys: 'g h', label: 'kb.help', roles: ['admin', 'subadmin', 'citizen'] },
  { keys: '/', label: 'kb.search', roles: ['admin', 'subadmin', 'citizen'] },
  { keys: '?', label: 'kb.showHelp', roles: ['admin', 'subadmin', 'citizen'] },
  { keys: 'Esc', label: 'kb.close', roles: ['admin', 'subadmin', 'citizen'] },
];

export default function ShortcutsHelp({ role, onClose }) {
  const { t } = useI18n();
  const closeRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    if (closeRef.current) closeRef.current.focus();
    return () => { if (previous && previous.focus) previous.focus(); };
  }, []);
  return (
    <div className="kb-overlay" onClick={onClose}>
      <div className="kb-dialog card" role="dialog" aria-modal="true" aria-labelledby="kb-title" onClick={e => e.stopPropagation()}>
        <div className="card-header d-flex justify-content-between align-items-center">
          <h2 id="kb-title" className="h6 mb-0"><i className="bi bi-keyboard me-2" aria-hidden="true"></i>{t('kb.title')}</h2>
          <button ref={closeRef} type="button" className="btn-close" aria-label={t('common.close')} onClick={onClose}></button>
        </div>
        <div className="card-body">
          <p className="small text-muted">{t('kb.hint')}</p>
          <table className="table table-sm mb-0">
            <tbody>
              {SHORTCUTS.filter(s => s.roles.includes(role)).map(s => (
                <tr key={s.keys}>
                  <td style={{ width: '35%' }}>{s.keys.split(' ').map((k, i) => <React.Fragment key={i}>{i > 0 && ' '}<kbd>{k}</kbd></React.Fragment>)}</td>
                  <td>{t(s.label)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
