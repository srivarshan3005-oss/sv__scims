import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { passwordError } from '../../utils/passwordCheck';
import { useI18n } from '../../i18n/I18n';
import AuthShell, { Field } from './AuthShell';

export default function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const bad = passwordError(pw, '', t);
    if (bad) { setError(bad); return; }
    if (pw !== pw2) { setError(t('v.pwMismatch')); return; }
    setBusy(true); setError('');
    try { await authAPI.resetPassword(token, pw); setDone(true); }
    catch (err) { setError(getErrorMessage(err, t)); }
    finally { setBusy(false); }
  };

  return (
    <AuthShell icon="bi-shield-check" title={t('reset.title')} subtitle={t('reset.sub')}>
      {!token ? <div className="alert alert-danger" role="alert">{t('reset.noToken')}</div>
        : done ? (
          <div role="status">
            <div className="alert alert-success">{t('reset.done')}</div>
            <Link className="btn btn-primary w-100" to="/login">{t('auth.signin')}</Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
            <Field id="rp-pw" label={t('account.newPassword')}>
              <input id="rp-pw" type="password" className="form-control" value={pw} onChange={(e) => { setPw(e.target.value); setError(''); }} autoComplete="new-password" />
              <div className="form-text">{t('v.pwPlaceholder')}</div>
            </Field>
            <Field id="rp-pw2" label={t('auth.confirm')}>
              <input id="rp-pw2" type="password" className="form-control" value={pw2} onChange={(e) => { setPw2(e.target.value); setError(''); }} autoComplete="new-password" />
            </Field>
            <button type="submit" className="btn btn-primary w-100" disabled={busy}>{busy ? t('common.loading') : t('reset.submit')}</button>
          </form>
        )}
    </AuthShell>
  );
}
