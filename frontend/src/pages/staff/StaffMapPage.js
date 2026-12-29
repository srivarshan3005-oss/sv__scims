import React from 'react';
import Layout from '../../components/common/Layout';
import StaffMapExplorer from '../../components/map/StaffMapExplorer';
import { useI18n } from '../../i18n/I18n';

/** Full-page complaint map for Super Admin (role="admin") and Sub Admin (role="subadmin"). */
export default function StaffMapPage({ role }) {
  const { t } = useI18n();
  return (
    <Layout role={role} title={t('mapx.pageTitle')} subtitle={role === 'admin' ? t('mapx.subAdmin') : t('mapx.subDept')}>
      <StaffMapExplorer role={role} />
    </Layout>
  );
}
