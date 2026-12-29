import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/common/Layout';
import { useAuth } from '../utils/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18n';
import { THEMES, LAYOUTS } from '../theme/themes';

const Pills = ({ value, options, onChange, label }) => (
  <div className="pill-row" role="radiogroup" aria-label={label}>
    {options.map(([v, text]) => (
      <button key={v} type="button" role="radio" aria-checked={value === v}
        className={`pill ${value === v ? 'on' : ''}`} onClick={() => onChange(v)}>{text}</button>
    ))}
  </div>
);

export default function SettingsPage() {
  const { isAdmin, isSubAdmin, logoutAll } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const doLogoutAll = async () => {
    setSigningOut(true); setSignOutError('');
    try { await logoutAll(); navigate('/login'); }
    catch (e) { setSignOutError(t('session.signOutAllFailed')); setSigningOut(false); }
  };
  const { settings, update, reset } = useTheme();
  const { t } = useI18n();
  const role = isAdmin ? 'admin' : isSubAdmin ? 'subadmin' : 'citizen';
  const Section = ({ title, children }) => (
    <div className="card mb-3"><div className="card-body">
      <h6 className="fw-bold mb-3">{title}</h6>{children}
    </div></div>
  );

  return (
    <Layout role={role} title={t('set.title')} subtitle={t('set.sub')}>
      <Section title={t('set.theme')}>
        <div className="row g-2">
          {Object.entries(THEMES).map(([key, th]) => (
            <div className="col-6 col-md-4 col-xl-3" key={key}>
              <button type="button" className={`swatch ${settings.theme === key ? 'on' : ''}`}
                aria-pressed={settings.theme === key}
                onClick={() => update({ theme: key, accent: key === 'custom' ? settings.accent : '' })}>
                <i style={{ background: key === 'custom' && settings.accent ? settings.accent : th.accent }}></i>{th.name}
              </button>
            </div>
          ))}
        </div>
        <div className="d-flex align-items-center gap-3 mt-3">
          <label htmlFor="accent" className="mb-0">{t('set.accent')}</label>
          <input id="accent" type="color" className="form-control form-control-color"
            value={settings.accent || THEMES[settings.theme].accent}
            onChange={e => update({ accent: e.target.value })} />
          {settings.accent && <button type="button" className="btn btn-sm btn-ghost" onClick={() => update({ accent: '' })}>✕</button>}
        </div>
      </Section>
      <Section title={t('set.mode')}>
        <Pills label={t('set.mode')} value={settings.mode} onChange={v => update({ mode: v })}
          options={[['light', t('mode.light')], ['dark', t('mode.dark')], ['system', t('mode.system')]]} />
      </Section>
      <Section title={t('set.layout')}>
        <Pills label={t('set.layout')} value={settings.layout} onChange={v => update({ layout: v })}
          options={Object.entries(LAYOUTS).map(([k, l]) => [k, l.name])} />
      </Section>
      <div className="row">
        <div className="col-md-6"><Section title={t('set.density')}>
          <Pills label={t('set.density')} value={settings.density} onChange={v => update({ density: v })}
            options={[['compact', t('density.compact')], ['comfortable', t('density.comfortable')], ['spacious', t('density.spacious')]]} />
        </Section></div>
        <div className="col-md-6"><Section title={t('set.motion')}>
          <Pills label={t('set.motion')} value={settings.motion} onChange={v => update({ motion: v })}
            options={[['auto', t('motion.auto')], ['full', t('motion.full')], ['reduced', t('motion.reduced')]]} />
        </Section></div>
        <div className="col-md-6"><Section title={`${t('set.font')} — ${settings.fontScale}%`}>
          <input type="range" className="form-range" min="85" max="125" step="5" aria-label={t('set.font')}
            value={settings.fontScale} onChange={e => update({ fontScale: Number(e.target.value) })} />
        </Section></div>
        <div className="col-md-6"><Section title={t('set.lang')}>
          <Pills label={t('set.lang')} value={settings.lang} onChange={v => update({ lang: v })}
            options={[['en', 'English'], ['ta', 'தமிழ்']]} />
        </Section></div>
      </div>
      <div className="card mb-3"><div className="card-body">
        <h2 className="h6">{t('session.title')}</h2>
        <p className="small text-muted mb-2">{t('session.signOutAllHelp')}</p>
        <button type="button" className="btn btn-sm btn-outline-danger" disabled={signingOut} onClick={doLogoutAll}>
          {signingOut ? <span className="spinner-border spinner-border-sm" aria-hidden="true"></span> : t('session.signOutAll')}
        </button>
        {signOutError && <div className="text-danger small mt-2" role="alert">{signOutError}</div>}
      </div></div>
      <button type="button" className="btn btn-ghost" onClick={reset}><i className="bi bi-arrow-counterclockwise me-2"></i>{t('set.reset')}</button>
    </Layout>
  );
}
