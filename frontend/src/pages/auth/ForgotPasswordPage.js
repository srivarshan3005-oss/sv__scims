import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { authAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';
import AuthShell, { Field } from './AuthShell';

const BACK = { CITIZEN: '/citizen/login', ADMIN: '/admin/login', SUB_ADMIN: '/subadmin/login' };

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!/\S+@\S+\.\S+/.test(email)) { setError(t('v.emailBad')); return; }
    setBusy(true); setError('');
    try { await authAPI.forgotPassword(email.trim()); setSent(true); }
    catch (err) { setError(getErrorMessage(err, t)); }
    finally { setBusy(false); }
  };

  return (
    <AuthShell icon="bi-key" title={t('forgot.title')} subtitle={t('forgot.sub')} backTo={BACK[params.get('portal')] || '/login'}>
      {sent ? (
        <div className="alert alert-success" role="status">{t('forgot.sent')}</div>
      ) : (
        <form onSubmit={submit} noValidate>
          {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
          <Field id="fp-email" label={t('auth.email')}>
            <input id="fp-email" type="email" className="form-control" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} autoComplete="email" />
          </Field>
          <button type="submit" className="btn btn-primary w-100" disabled={busy}>{busy ? t('common.loading') : t('forgot.send')}</button>
        </form>
      )}
    </AuthShell>
  );
}
