import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import AnnouncementBanner from './AnnouncementBanner';
import ShortcutsHelp from './ShortcutsHelp';
import NotificationBell from './NotificationBell';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18n';

// "g" then a key jumps to a page (like GitHub); only active when focus is not inside a form field.
const GO = {
  admin:    { d: '/admin/dashboard', c: '/admin/complaints', m: '/admin/map', r: '/admin/reports', s: '/settings', h: '/help' },
  subadmin: { d: '/subadmin/dashboard', c: '/subadmin/complaints', m: '/subadmin/map', r: '/subadmin/reports', s: '/settings', h: '/help' },
  citizen:  { d: '/citizen/dashboard', c: '/citizen/complaints', n: '/citizen/complaints/new', s: '/settings', h: '/help' },
};

export default function Layout({ children, role, title, subtitle }) {
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const navigate = useNavigate();
  const pending = useRef(null);
  const { settings, update, resolvedMode } = useTheme();
  const { t, lang, setLang } = useI18n();
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target;
      if (el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)) return;
      if (e.key === 'Escape') { setHelp(false); return; }
      if (e.key === '?') { e.preventDefault(); setHelp(h => !h); return; }
      if (e.key === '/') {
        const box = document.querySelector('[data-shortcut-search]');
        if (box) { e.preventDefault(); box.focus(); }
        return;
      }
      if (pending.current) {
        clearTimeout(pending.current); pending.current = null;
        const dest = (GO[role] || GO.citizen)[e.key];
        if (dest) { e.preventDefault(); navigate(dest); }
        return;
      }
      if (e.key === 'g') pending.current = setTimeout(() => { pending.current = null; }, 1200);
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (pending.current) clearTimeout(pending.current); };
  }, [role, navigate]);

  const toggleMode = () => update({ mode: resolvedMode === 'dark' ? 'light' : 'dark' });

  return (
    <div className="d-flex">
      <Sidebar role={role} open={open} onNavigate={() => setOpen(false)} />
      {open && <div className="nav-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className="main-content flex-grow-1">
        <div className="content-header">
          <div className="d-flex align-items-center gap-2">
            <button type="button" className="icon-btn mobile-nav-toggle" aria-label={t('nav.openMenu')} onClick={() => setOpen(o => !o)}>
              <i className="bi bi-list"></i>
            </button>
            <div>
              <h5 className="mb-0 fw-bold">{title}</h5>
              {subtitle && <small className="text-muted">{subtitle}</small>}
            </div>
          </div>
          <div className="topbar-tools">
            <button type="button" className="icon-btn" onClick={() => setHelp(true)} aria-label={t('kb.open')} title={t('kb.open')}>
              <i className="bi bi-keyboard" aria-hidden="true"></i>
            </button>
            <NotificationBell />
            <button type="button" className="icon-btn" onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
              aria-label={t('nav.switchLang')} title="English / தமிழ்">
              <span style={{ fontSize: '.8rem', fontWeight: 700 }}>{lang === 'en' ? 'த' : 'EN'}</span>
            </button>
            <button type="button" className="icon-btn" onClick={toggleMode} aria-label={t('nav.toggleMode')}
              title={settings.mode}>
              <i className={`bi ${resolvedMode === 'dark' ? 'bi-sun' : 'bi-moon-stars'}`}></i>
            </button>
          </div>
        </div>
        <main className="content-body" id="main-content">
          <AnnouncementBanner />
          {children}
        </main>
        {help && <ShortcutsHelp role={role} onClose={() => setHelp(false)} />}
      </div>
    </div>
  );
}
