import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/common/Layout';
import { accountAPI } from '../api';
import { useAuth } from '../utils/AuthContext';
import { useI18n } from '../i18n/I18n';
import { getErrorMessage, formatDate } from '../utils/helpers';
import { passwordError } from '../utils/passwordCheck';

const Section = ({ id, title, children }) => (
  <section className="card mb-3" aria-labelledby={id}><div className="card-body">
    <h6 className="fw-bold mb-3" id={id}>{title}</h6>{children}
  </div></section>
);

/** Account and security for every role: profile, language, e-mail, password, notifications, devices, deactivation. */
export default function AccountPage() {
  const { t, setLang } = useI18n();
  const { isAdmin, isSubAdmin, logout, logoutAll } = useAuth();
  const navigate = useNavigate();
  const role = isAdmin ? 'admin' : isSubAdmin ? 'subadmin' : 'citizen';
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ fullName: '', phone: '', address: '', preferredLanguage: 'en' });
  const [prefs, setPrefs] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [msg, setMsg] = useState({});           // per-section { ok, text }
  const say = (k, ok, text) => setMsg((m) => ({ ...m, [k]: { ok, text } }));
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [mail, setMail] = useState({ password: '', email: '' });
  const [deact, setDeact] = useState({ open: false, password: '' });
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, pr, s] = await Promise.all([accountAPI.profile(), accountAPI.prefs(), accountAPI.sessions()]);
      setProfile(p.data.data);
      setForm({ fullName: p.data.data.fullName || '', phone: p.data.data.phone || '', address: p.data.data.address || '', preferredLanguage: p.data.data.preferredLanguage || 'en' });
      setPrefs(pr.data.data); setSessions(s.data.data || []);
    } catch (e) { setLoadError(getErrorMessage(e, t)); }
  }, [t]);
  useEffect(() => { load(); }, [load]);

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      const r = await accountAPI.updateProfile(form);
      setProfile(r.data.data);
      setLang(form.preferredLanguage);
      say('profile', true, t('account.saved'));
    } catch (err) { say('profile', false, getErrorMessage(err, t)); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    const bad = passwordError(pw.next, profile && profile.email, t);
    if (!pw.current) return say('pw', false, t('account.currentReq'));
    if (bad) return say('pw', false, bad);
    if (pw.next !== pw.confirm) return say('pw', false, t('v.pwMismatch'));
    try {
      await accountAPI.changePassword(pw.current, pw.next);
      logout();                                   // the server ended every session
      navigate('/login');
    } catch (err) { say('pw', false, getErrorMessage(err, t)); }
  };

  const changeEmail = async (e) => {
    e.preventDefault();
    if (!/\S+@\S+\.\S+/.test(mail.email)) return say('mail', false, t('v.emailBad'));
    try { await accountAPI.changeEmail(mail.password, mail.email.trim()); setMail({ password: '', email: '' }); say('mail', true, t('account.emailSent')); }
    catch (err) { say('mail', false, getErrorMessage(err, t)); }
  };

  const verifyRequest = async () => {
    try { await accountAPI.verifyRequest(); say('mail', true, t('account.verifySent')); }
    catch (err) { say('mail', false, getErrorMessage(err, t)); }
  };

  const togglePref = async (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try { await accountAPI.savePrefs(next); say('prefs', true, t('account.saved')); }
    catch (err) { setPrefs(prefs); say('prefs', false, getErrorMessage(err, t)); }
  };

  const endSession = async (id) => {
    try { await accountAPI.endSession(id); setSessions((s) => s.filter((x) => x.id !== id)); }
    catch (err) { say('sessions', false, getErrorMessage(err, t)); }
  };

  const signOutAll = async () => { try { await logoutAll(); navigate('/login'); } catch (err) { say('sessions', false, t('session.signOutAllFailed')); } };

  const deactivate = async (e) => {
    e.preventDefault();
    try { await accountAPI.deactivate(deact.password); logout(); navigate('/login'); }
    catch (err) { say('deact', false, getErrorMessage(err, t)); }
  };

  const Note = ({ k }) => (msg[k] ? <div className={`alert ${msg[k].ok ? 'alert-success' : 'alert-danger'} py-2 small mt-2`} role={msg[k].ok ? 'status' : 'alert'}>{msg[k].text}</div> : null);
  const PREF_ROWS = [['inApp', 'account.pref.inApp'], ['email', 'account.pref.email'], ['status', 'account.pref.status'], ['assignment', 'account.pref.assignment'], ['escalation', 'account.pref.escalation']];

  return (
    <Layout role={role} title={t('account.title')} subtitle={t('account.sub')}>
      {loadError && <div className="alert alert-danger" role="alert">{loadError}</div>}
      {!profile && !loadError && <div role="status">{t('common.loading')}</div>}
      {profile && (
        <>
          <Section id="acc-profile" title={t('account.profile')}>
            <form onSubmit={saveProfile} noValidate>
              <div className="row g-3">
                <div className="col-md-6"><label className="form-label" htmlFor="ac-name">{t('auth.fullName')}</label>
                  <input id="ac-name" className="form-control" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label" htmlFor="ac-phone">{t('auth.phone')}</label>
                  <input id="ac-phone" className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="numeric" /></div>
                <div className="col-12"><label className="form-label" htmlFor="ac-addr">{t('auth.address')}</label>
                  <textarea id="ac-addr" rows={2} className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label" htmlFor="ac-lang">{t('account.language')}</label>
                  <select id="ac-lang" className="form-select" value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}>
                    <option value="en">{t('lang.en')}</option><option value="ta">தமிழ்</option></select></div>
                {profile.departmentName && <div className="col-md-6"><div className="form-label">{t('account.department')}</div><div className="form-control-plaintext">{profile.departmentName}</div></div>}
              </div>
              <button className="btn btn-primary mt-3" type="submit">{t('account.save')}</button>
              <Note k="profile" />
            </form>
          </Section>

          <Section id="acc-email" title={t('account.email')}>
            <p className="mb-2">{profile.email} <span className={`badge ${profile.emailVerified ? 'bg-success' : 'bg-secondary'}`}>{t(profile.emailVerified ? 'account.verified' : 'account.unverified')}</span></p>
            {!profile.emailVerified && <button type="button" className="btn btn-sm btn-outline-primary mb-3" onClick={verifyRequest}>{t('account.sendVerify')}</button>}
            <form onSubmit={changeEmail} noValidate>
              <div className="row g-2">
                <div className="col-md-5"><label className="form-label" htmlFor="ac-newmail">{t('account.newEmail')}</label>
                  <input id="ac-newmail" type="email" className="form-control" value={mail.email} onChange={(e) => setMail({ ...mail, email: e.target.value })} autoComplete="email" /></div>
                <div className="col-md-5"><label className="form-label" htmlFor="ac-mailpw">{t('account.confirmWithPassword')}</label>
                  <input id="ac-mailpw" type="password" className="form-control" value={mail.password} onChange={(e) => setMail({ ...mail, password: e.target.value })} autoComplete="current-password" /></div>
                <div className="col-md-2 d-flex align-items-end"><button className="btn btn-outline-primary w-100" type="submit">{t('account.changeEmail')}</button></div>
              </div>
              <div className="form-text">{t('account.emailHelp')}</div>
              <Note k="mail" />
            </form>
          </Section>

          <Section id="acc-pw" title={t('account.password')}>
            <form onSubmit={changePassword} noValidate>
              <div className="row g-2">
                <div className="col-md-4"><label className="form-label" htmlFor="ac-cur">{t('account.currentPassword')}</label>
                  <input id="ac-cur" type="password" className="form-control" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /></div>
                <div className="col-md-4"><label className="form-label" htmlFor="ac-new">{t('account.newPassword')}</label>
                  <input id="ac-new" type="password" className="form-control" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" /></div>
                <div className="col-md-4"><label className="form-label" htmlFor="ac-conf">{t('auth.confirm')}</label>
                  <input id="ac-conf" type="password" className="form-control" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" /></div>
              </div>
              <div className="form-text">{t('v.pwPlaceholder')} {t('account.pwSignsOut')}</div>
              <button className="btn btn-primary mt-3" type="submit">{t('account.changePassword')}</button>
              <Note k="pw" />
            </form>
          </Section>

          {prefs && (
            <Section id="acc-prefs" title={t('account.notifications')}>
              {PREF_ROWS.map(([k, label]) => (
                <div className="form-check form-switch mb-1" key={k}>
                  <input className="form-check-input" type="checkbox" id={`pref-${k}`} checked={!!prefs[k]} onChange={() => togglePref(k)} />
                  <label className="form-check-label" htmlFor={`pref-${k}`}>{t(label)}</label>
                </div>
              ))}
              <div className="form-text">{t('account.pref.emailHelp')}</div>
              <Note k="prefs" />
            </Section>
          )}

          <Section id="acc-sessions" title={t('account.sessions')}>
            {sessions.length === 0 ? <div className="text-muted small">{t('account.noSessions')}</div> : (
              <ul className="list-group mb-3">
                {sessions.map((s) => (
                  <li className="list-group-item d-flex justify-content-between align-items-center" key={s.id}>
                    <div><div className="fw-semibold">{s.device}</div>
                      <div className="small text-muted">{s.ip || '—'} · {t('account.lastUsed')}: {formatDate(s.lastUsedAt || s.signedInAt)}</div></div>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => endSession(s.id)}>{t('account.endSession')}</button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="btn btn-outline-danger" onClick={signOutAll}>{t('session.signOutAll')}</button>
            <Note k="sessions" />
          </Section>

          <Section id="acc-deact" title={t('account.deactivate')}>
            <p className="small text-muted">{t('account.deactivateHelp')}</p>
            {!deact.open ? <button type="button" className="btn btn-outline-danger" onClick={() => setDeact({ open: true, password: '' })}>{t('account.deactivate')}</button> : (
              <form onSubmit={deactivate} noValidate className="row g-2 align-items-end">
                <div className="col-md-6"><label className="form-label" htmlFor="ac-dpw">{t('account.confirmWithPassword')}</label>
                  <input id="ac-dpw" type="password" className="form-control" value={deact.password} onChange={(e) => setDeact({ ...deact, password: e.target.value })} autoComplete="current-password" /></div>
                <div className="col-md-6 d-flex gap-2"><button className="btn btn-danger" type="submit" disabled={!deact.password}>{t('account.deactivateConfirm')}</button>
                  <button className="btn btn-outline-secondary" type="button" onClick={() => setDeact({ open: false, password: '' })}>{t('common.cancel')}</button></div>
              </form>
            )}
            <Note k="deact" />
          </Section>
        </>
      )}
    </Layout>
  );
}
