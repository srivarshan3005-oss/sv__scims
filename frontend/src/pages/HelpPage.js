import React from 'react';
import Layout from '../components/common/Layout';
import { useAuth } from '../utils/AuthContext';
import { useI18n } from '../i18n/I18n';
import { roleOf } from './NotificationsPage';

export default function HelpPage() {
  const role = roleOf(useAuth()); const { t } = useI18n();
  return (
    <Layout role={role} title={t('help.title')} subtitle={t('help.sub')}>
      <div className="lp-faq" style={{ maxWidth: 820 }}>
        {[1, 2, 3, 4, 5, 6].map(n => (
          <details key={n} className="glass"><summary>{t(`help.${n}q`)}</summary><p className="mt-2 mb-0 text-muted">{t(`help.${n}a`)}</p></details>))}
      </div>
    </Layout>
  );
}
