import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { profileAPI, complaintAPI, categoryAPI } from '../../api';
import { WidgetCustomizer, useDashboardLayout } from '../../components/common/DashboardWidgets';
import { formatDate, getErrorMessage } from '../../utils/helpers';
import { useAuth } from '../../utils/AuthContext';
import { useI18n } from '../../i18n/I18n';

const WIDGET_IDS = ['stats', 'actions', 'recent'];
const WIDGET_LABELS = { stats: 'dw.w.stats', actions: 'dw.w.actions', recent: 'dw.w.recent' };

export default function CitizenDashboard() {
  const { t } = useI18n();
  const { user } = useAuth();
  const layout = useDashboardLayout(WIDGET_IDS);
  const [categories, setCategories] = useState([]);
  const [stats, setStats]         = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dashRes, compRes] = await Promise.all([
          profileAPI.getDashboard(),
          complaintAPI.getMyComplaints(0, 5),
        ]);
        setStats(dashRes.data.data);
        setComplaints(compRes.data.data.content || []);
      } catch (err) {
        setError(getErrorMessage(err, t));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
    categoryAPI.getActive().then(r => setCategories(r.data.data || [])).catch(() => {});
  }, [t]);

  const statCards = stats ? [
    { label: t('l.total-complaints'), value: stats.totalComplaints,    icon: 'bi-clipboard-data', border: 'border-primary', color: '#2563eb' },
    { label: t('l.pending'),          value: stats.pendingComplaints,  icon: 'bi-hourglass-split', border: 'border-warning', color: '#d97706' },
    { label: t('l.in-progress'),      value: stats.inProgressComplaints, icon: 'bi-arrow-repeat', border: 'border-info',    color: '#0891b2' },
    { label: t('l.resolved'),         value: stats.resolvedComplaints, icon: 'bi-check-circle',   border: 'border-success', color: '#16a34a' },
  ] : [];

  if (loading) return (
    <Layout role="citizen" title={t('l.dashboard')}>
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: 300 }}>
        <div className="spinner-border text-primary"></div>
      </div>
    </Layout>
  );

  const WIDGETS = {
    stats: (
      <div className="col-12" key="stats">
      <div className="row g-3">
        {statCards.map(card => (
          <div key={card.label} className="col-6 col-lg-3">
            <div className={`stat-card ${card.border}`}>
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <div className="stat-value" style={{ color: card.color }}>{card.value}</div>
                  <div className="stat-label">{card.label}</div>
                </div>
                <i className={`bi ${card.icon} stat-icon`} style={{ color: card.color }}></i>
              </div>
            </div>
          </div>
        ))}
      </div>
      </div>
    ),
    actions: (
      <div className="col-lg-4" key="actions">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center gap-2">
              <i className="bi bi-lightning text-warning"></i>
              {t('l.quick-actions')}
            </div>
            <div className="card-body">
              <div className="d-grid gap-2">
                <Link to="/citizen/complaints/new" className="btn btn-primary">
                  <i className="bi bi-plus-circle me-2"></i>{t('l.file-new-complaint')}
                </Link>
                <Link to="/citizen/complaints" className="btn btn-outline-secondary">
                  <i className="bi bi-list-ul me-2"></i>{t('l.view-all-complaints')}
                </Link>
                <Link to="/citizen/profile" className="btn btn-outline-secondary">
                  <i className="bi bi-person-gear me-2"></i>{t('l.edit-profile')}
                </Link>
              </div>

              <hr />
              <h6 className="fw-semibold mb-3" style={{ fontSize: '0.85rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {t('l.complaint-categories')}
              </h6>
              <div className="d-flex flex-wrap gap-1">
                {categories.map(cat => (
                  <span key={cat.id} className="badge bg-light text-secondary" style={{ fontWeight: 500 }}>{cat.name}</span>
                ))}
              </div>
            </div>
          </div>
      </div>
    ),
    recent: (
      <div className="col-lg-8" key="recent">
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <div className="d-flex align-items-center gap-2">
                <i className="bi bi-clock-history text-primary"></i>
                {t('l.recent-complaints')}
              </div>
              <Link to="/citizen/complaints" className="btn btn-sm btn-outline-primary">
                {t('l.view-all')}
              </Link>
            </div>
            <div className="card-body p-0">
              {complaints.length === 0 ? (
                <div className="text-center py-5">
                  <i className="bi bi-inbox" style={{ fontSize: '3rem', color: '#cbd5e1' }}></i>
                  <p className="text-muted mt-2 mb-0">{t('l.no-complaints-yet')}</p>
                  <Link to="/citizen/complaints/new" className="btn btn-primary btn-sm mt-3">
                    {t('l.file-your-first-complaint')}
                  </Link>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>{t('l.id')}</th>
                        <th>{t('l.title')}</th>
                        <th>{t('l.category')}</th>
                        <th>{t('l.status')}</th>
                        <th>{t('l.date')}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {complaints.map(c => (
                        <tr key={c.id}>
                          <td className="text-muted">#{c.id}</td>
                          <td>
                            <div className="text-truncate-2" style={{ maxWidth: 180 }} title={c.title}>
                              {c.title}
                            </div>
                          </td>
                          <td><span className="badge bg-light text-secondary">{c.categoryName}</span></td>
                          <td><StatusBadge status={c.status} /></td>
                          <td className="text-muted" style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                            {formatDate(c.createdAt).split(',')[0]}
                          </td>
                          <td>
                            <Link to={`/citizen/complaints/${c.id}`} className="btn btn-sm btn-outline-primary">
                              <i className="bi bi-eye"></i>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
      </div>
    ),
  };

  return (
    <Layout role="citizen" title={t('l.dashboard')} subtitle={t('x.welcome', { name: user?.fullName })}>
      {error && <div className="alert alert-danger">{error}</div>}

      <WidgetCustomizer order={layout.order} hidden={layout.hidden} labels={WIDGET_LABELS} onSaved={layout.setSaved} />
      <div className="row g-4">
        {layout.visible.map(id => WIDGETS[id])}
      </div>
    </Layout>
  );
}
