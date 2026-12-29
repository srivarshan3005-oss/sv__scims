import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';
import AuthShell from './AuthShell';

export default function VerifyEmailPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState(token ? { phase: 'working' } : { phase: 'error', message: t('reset.noToken') });

  useEffect(() => {
    if (!token) return;
    authAPI.verifyEmail(token).then(() => setState({ phase: 'ok' }))
      .catch((e) => setState({ phase: 'error', message: getErrorMessage(e, t) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <AuthShell icon="bi-envelope-check" title={t('verify.title')}>
      {state.phase === 'working' && <div role="status" className="text-center"><span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>{t('common.loading')}</div>}
      {state.phase === 'ok' && <div role="status"><div className="alert alert-success">{t('verify.ok')}</div><Link className="btn btn-primary w-100" to="/login">{t('auth.signin')}</Link></div>}
      {state.phase === 'error' && <div className="alert alert-danger" role="alert">{state.message}</div>}
    </AuthShell>
  );
}
