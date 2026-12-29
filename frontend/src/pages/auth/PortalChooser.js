import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18n';
import AuthShell from './AuthShell';

const CARDS = [
  { key: 'citizen', icon: 'bi-person-circle', login: '/citizen/login', create: '/citizen/register', createKey: 'portal.createAccount' },
  { key: 'admin', icon: 'bi-shield-lock', login: '/admin/login', create: '/admin/enroll', createKey: 'portal.enrollLink' },
  { key: 'subadmin', icon: 'bi-diagram-3', login: '/subadmin/login', create: '/subadmin/enroll', createKey: 'portal.enrollLink' },
];

/** /login: three clearly separate doors. Nothing here sets or accepts a role. */
export default function PortalChooser() {
  const { t } = useI18n();
  return (
    <AuthShell icon="bi-door-open" title={t('portal.chooseTitle')} subtitle={t('portal.chooseSub')} backTo="/" wide>
      <div className="d-grid gap-3">
        {CARDS.map((c) => (
          <div key={c.key} className="border rounded p-3">
            <div className="d-flex align-items-center gap-2 mb-1">
              <i className={`bi ${c.icon} fs-4 text-primary`} aria-hidden="true"></i>
              <strong>{t(`portal.${c.key}`)}</strong>
            </div>
            <div className="small text-muted mb-2">{t(`portal.${c.key}.desc`)}</div>
            <div className="d-flex gap-2 flex-wrap">
              <Link className="btn btn-primary btn-sm" to={c.login}>{t('auth.signin')}</Link>
              <Link className="btn btn-outline-secondary btn-sm" to={c.create}>{t(c.createKey)}</Link>
            </div>
          </div>
        ))}
      </div>
    </AuthShell>
  );
}
