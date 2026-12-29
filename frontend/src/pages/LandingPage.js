import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18n';
import { useTheme } from '../theme/ThemeContext';

const FEATURES = [
  ['bi-clipboard2-check', 1], ['bi-diagram-3', 2], ['bi-geo-alt', 3],
  ['bi-shield-lock', 4], ['bi-bar-chart-line', 5], ['bi-translate', 6],
];
const PORTALS = [
  ['citizen', 'bi-person-circle', '/citizen/login', '/citizen/register', 'portal.createAccount'],
  ['admin', 'bi-shield-lock', '/admin/login', '/admin/enroll', 'portal.enrollLink'],
  ['subadmin', 'bi-diagram-3', '/subadmin/login', '/subadmin/enroll', 'portal.enrollLink'],
];
const STEPS = [['01', 'how.1'], ['02', 'how.2'], ['03', 'how.3']];

export default function LandingPage() {
  const { t, lang, setLang } = useI18n();
  const { update, resolvedMode } = useTheme();

  return (
    <div className="lp">
      <header className="lp-nav glass">
        <Link to="/" className="lp-brand"><i className="bi bi-buildings"></i>SCIMS<span>.</span></Link>
        <nav className="lp-links" aria-label={t('landing.sections')}>
          <a href="#features">{t('nav.features')}</a><a href="#how">{t('nav.how')}</a>
          <a href="#security">{t('nav.security')}</a><a href="#faq">{t('nav.faq')}</a>
        </nav>
        <div className="d-flex gap-2 align-items-center">
          <button className="icon-btn" type="button" aria-label={t('nav.switchLang')} onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}>
            <span style={{ fontSize: '.8rem', fontWeight: 700 }}>{lang === 'en' ? 'த' : 'EN'}</span></button>
          <button className="icon-btn" type="button" aria-label={t('nav.toggleMode')}
            onClick={() => update({ mode: resolvedMode === 'dark' ? 'light' : 'dark' })}>
            <i className={`bi ${resolvedMode === 'dark' ? 'bi-sun' : 'bi-moon-stars'}`}></i></button>
          <Link to="/login" className="btn btn-ghost btn-sm d-none d-sm-inline-block">{t('nav.login')}</Link>
          <Link to="/citizen/register" className="btn btn-primary btn-sm">{t('nav.register')}</Link>
        </div>
      </header>

      <main>
        <section className="lp-section lp-hero">
          <div>
            <span className="lp-badge glass"><i className="bi bi-stars" style={{ color: 'var(--accent)' }}></i>{t('hero.badge')}</span>
            <h1 className="lp-title"><em>{t('hero.title')}</em></h1>
            <p className="lp-sub">{t('hero.sub')}</p>
            <div className="d-flex gap-2 flex-wrap mt-4">
              <Link to="/citizen/register" className="btn btn-primary btn-lg">{t('hero.cta1')} <i className="bi bi-arrow-right ms-1"></i></Link>
              <Link to="/login" className="btn btn-ghost btn-lg">{t('hero.cta2')}</Link>
            </div>
          </div>
          {/* Representative preview built from the real status vocabulary; no fabricated statistics. */}
          <div className="lp-stack" aria-hidden="true">
            <div className="glass lp-float a">
              <div className="d-flex justify-content-between mb-2"><strong>{t('landing.mockTimeline')}</strong><i className="bi bi-three-dots"></i></div>
              {[['PENDING', 'badge-pending'], ['IN_PROGRESS', 'badge-in_progress'], ['RESOLVED', 'badge-resolved']].map(([s, c]) => (
                <div key={s} className="d-flex align-items-center gap-2 mb-2"><span className={`status-badge ${c}`}>{s.replace('_', ' ')}</span>
                  <div style={{ flex: 1, height: 6, borderRadius: 6, background: 'var(--line)' }}></div></div>))}
            </div>
            <div className="glass lp-float b"><i className="bi bi-geo-alt-fill" style={{ color: 'var(--accent)' }}></i> {t('landing.mockLocation')}</div>
            <div className="glass lp-float c"><i className="bi bi-bell-fill" style={{ color: 'var(--accent)' }}></i> {t('landing.mockNotify')}</div>
          </div>
        </section>

        <section id="portals" className="lp-section" aria-labelledby="portals-h">
          <h2 className="lp-h2 display-font" id="portals-h">{t('portal.chooseTitle')}</h2>
          <div className="lp-grid">
            {PORTALS.map(([key, icon, login, create, createKey]) => (
              <article key={key} className="glass lp-feature">
                <div className="lp-ico"><i className={`bi ${icon}`} aria-hidden="true"></i></div>
                <h3 className="h6 fw-bold">{t(`portal.${key}`)}</h3>
                <p className="text-muted">{t(`portal.${key}.desc`)}</p>
                <div className="d-flex gap-2 flex-wrap">
                  <Link to={login} className="btn btn-primary btn-sm">{t('auth.signin')}</Link>
                  <Link to={create} className="btn btn-ghost btn-sm">{t(createKey)}</Link>
                </div>
              </article>))}
          </div>
        </section>

        <section id="features" className="lp-section">
          <h2 className="lp-h2 display-font">{t('feat.title')}</h2>
          <div className="lp-grid">
            {FEATURES.map(([icon, n]) => (
              <article key={n} className="glass lp-feature">
                <div className="lp-ico"><i className={`bi ${icon}`}></i></div>
                <h3 className="h6 fw-bold">{t(`feat.${n}.t`)}</h3>
                <p className="mb-0 text-muted">{t(`feat.${n}.d`)}</p>
              </article>))}
          </div>
        </section>

        <section id="how" className="lp-section">
          <h2 className="lp-h2 display-font">{t('how.title')}</h2>
          <div className="lp-grid">
            {STEPS.map(([n, k]) => (
              <div key={n} className="glass lp-feature"><div className="lp-step-n">{n}</div>
                <h3 className="h5 fw-bold">{t(k)}</h3><p className="mb-0 text-muted">{t(`${k}d`)}</p></div>))}
          </div>
        </section>

        <section id="security" className="lp-section">
          <div className="glass p-4 p-md-5">
            <h2 className="lp-h2 display-font mb-3"><i className="bi bi-shield-check me-2" style={{ color: 'var(--accent)' }}></i>{t('sec.title')}</h2>
            <p className="text-muted mb-0" style={{ maxWidth: '44rem' }}>{t('sec.d')}</p>
          </div>
        </section>

        <section id="faq" className="lp-section lp-faq" style={{ maxWidth: 820 }}>
          <h2 className="lp-h2 display-font">{t('faq.title')}</h2>
          {[1, 2, 3].map(n => (
            <details key={n} className="glass"><summary>{t(`faq.${n}q`)}</summary><p className="mt-2 mb-0 text-muted">{t(`faq.${n}a`)}</p></details>))}
        </section>
      </main>

      <footer className="lp-footer">© {new Date().getFullYear()} SCIMS · {t('footer.rights')} · <Link to="/area-summary">{t('landing.areaSummary')}</Link></footer>
    </div>
  );
}
