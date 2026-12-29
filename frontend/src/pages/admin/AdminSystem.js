import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { healthAPI } from '../../api';
import { useI18n } from '../../i18n/I18n';

/** Application and database health as reported by /public/health (live query, nothing cached or invented). */
export default function AdminSystem() {
  const { t } = useI18n();
  const [state, setState] = useState({ loading: true });
  const load = useCallback(async () => {
    setState({ loading: true });
    try { const r = await healthAPI.get(); setState({ data: r.data.data, at: new Date() }); }
    catch (e) { setState({ data: e?.response?.data?.data || { application: 'UNREACHABLE', database: 'UNKNOWN' }, at: new Date() }); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const d = state.data;
  const badge = (v) => <span className={`badge ${v === 'UP' ? 'bg-success' : 'bg-danger'}`}>{v}</span>;
  return (
    <Layout role="admin" title={t('sys.title')} subtitle={t('sys.sub')}>
      <div className="card mb-3"><div className="card-body">
        {state.loading && <div role="status">{t('common.loading')}</div>}
        {d && (
          <dl className="row mb-0" data-testid="health">
            <dt className="col-sm-4">{t('sys.app')}</dt><dd className="col-sm-8">{badge(d.application)}</dd>
            <dt className="col-sm-4">{t('sys.db')}</dt><dd className="col-sm-8">{badge(d.database)}</dd>
            {d.databaseProduct && (<><dt className="col-sm-4">{t('sys.product')}</dt><dd className="col-sm-8">{d.databaseProduct}</dd></>)}
            {d.schemaVersion && (<><dt className="col-sm-4">{t('sys.schema')}</dt><dd className="col-sm-8">{d.schemaVersion}</dd></>)}
            {state.at && (<><dt className="col-sm-4">{t('sys.checked')}</dt><dd className="col-sm-8">{state.at.toLocaleString()}</dd></>)}
          </dl>)}
        <button type="button" className="btn btn-outline-primary mt-3" onClick={load}>{t('rep.refresh')}</button>
      </div></div>
      <p className="small text-muted">{t('sys.securityNote')} <Link to="/admin/audit">{t('nav.audit')}</Link></p>
    </Layout>
  );
}
