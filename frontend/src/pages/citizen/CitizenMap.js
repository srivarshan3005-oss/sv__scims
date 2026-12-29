import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import Layout from '../../components/common/Layout';
import { complaintAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

const ComplaintMap = lazy(() => import('../../components/common/ComplaintMap'));

/** The citizen's own complaints on the shared map. The server returns only complaints owned by the signed-in citizen. */
export default function CitizenMap() {
  const { t } = useI18n();
  const [data, setData] = useState({ points: [], limit: 0, truncated: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true); setError('');
    complaintAPI.myMap()
      .then(r => setData(r.data.data))
      .catch(e => setError(getErrorMessage(e, t)))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => { load(); }, [load]);

  return (
    <Layout role="citizen" title={t('citizenMap.title')} subtitle={t('citizenMap.subtitle')}>
      <div className="card mb-4">
        <div className="card-body p-0">
          <Suspense fallback={<div className="p-3 text-muted small" role="status">{t('map.loading')}</div>}>
            <ComplaintMap complaints={data.points} height="560px" zoom={15}
              detailPath={(c) => `/citizen/complaints/${c.id}`}
              loading={loading} error={error} onRetry={load} emptyKey="citizenMap.empty" />
          </Suspense>
        </div>
        {data.truncated && <div className="card-footer small text-muted">{t('citizenMap.truncated', { n: data.limit })}</div>}
      </div>
    </Layout>
  );
}
