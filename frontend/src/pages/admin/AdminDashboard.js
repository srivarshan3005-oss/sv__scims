import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { PriorityBadge } from '../../components/common/StatusBadge';
import { adminUserAPI, adminComplaintAPI } from '../../api';
import { formatDate, getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';
import StaffMapExplorer from '../../components/map/StaffMapExplorer';
import { WidgetCustomizer, useDashboardLayout } from '../../components/common/DashboardWidgets';


const WIDGET_IDS = ['stats', 'map', 'pending', 'charts'];
const WIDGET_LABELS = { stats: 'dw.w.stats', map: 'dw.w.map', pending: 'dw.w.pending', charts: 'dw.w.charts' };

export default function AdminDashboard() {
  const { t } = useI18n();
  const layout = useDashboardLayout(WIDGET_IDS);
  const [stats, setStats]               = useState(null);
  const [complaints, setComplaints]     = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');

  useEffect(() => {
    Promise.all([
      adminUserAPI.getDashboard(),
      adminComplaintAPI.getAll({ page: 0, size: 8, status: 'PENDING' }),
    ])
      .then(([dashRes, compRes]) => {
        setStats(dashRes.data.data);
        setComplaints(compRes.data.data.content || []);
      })
      .catch(err => setError(getErrorMessage(err, t)))
      .finally(() => setLoading(false));
  }, [t]);

  const statCards = stats ? [
    { label: t('l.total-complaints'), value: stats.totalComplaints,      icon: 'bi-clipboard-data',  border: 'border-primary', color: '#2563eb' },
    { label: t('l.pending'),          value: stats.pendingComplaints,    icon: 'bi-hourglass-split',  border: 'border-warning', color: '#d97706' },
    { label: t('l.in-progress'),      value: stats.inProgressComplaints, icon: 'bi-arrow-repeat',     border: 'border-info',    color: '#0891b2' },
    { label: t('l.resolved'),         value: stats.resolvedComplaints,   icon: 'bi-check-circle',     border: 'border-success', color: '#16a34a' },
    { label: t('l.rejected'),         value: stats.rejectedComplaints,   icon: 'bi-x-circle',         border: 'border-danger',  color: '#dc2626' },
    { label: t('l.total-citizens'),   value: stats.totalUsers,           icon: 'bi-people',           border: 'border-primary', color: '#7c3aed' },
  ] : [];

  if (loading) return (
    <Layout role="admin" title={t('l.admin-dashboard')}>
      <div className="d-flex justify-content-center py-5">
        <div className="spinner-border text-primary"></div>
      </div>
    </Layout>
  );

  const WIDGETS = {
    stats: (
      <div className="col-12" key="stats">
      <div className="row g-3">
        {statCards.map(card => (
          <div key={card.label} className="col-6 col-lg-4 col-xl-2">
            <div className={`stat-card ${card.border}`}>
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <div className="stat-value" style={{ color: card.color, fontSize: '1.75rem' }}>{card.value}</div>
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
    map: (
      <div className="col-12" key="map">
        <StaffMapExplorer role="admin" compact />
      </div>
    ),
    pending: (
      <div className="col-lg-8" key="pending">
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <div className="d-flex align-items-center gap-2">
                <i className="bi bi-hourglass-split text-warning"></i>
                {t('l.pending-complaints')}
                <span className="badge bg-warning text-dark">{complaints.length}</span>
              </div>
              <Link to="/admin/complaints?status=PENDING" className="btn btn-sm btn-outline-warning">
                {t('l.view-all-pending')}
              </Link>
            </div>
            <div className="card-body p-0">
              {complaints.length === 0 ? (
                <div className="text-center py-4">
                  <i className="bi bi-check-all text-success" style={{ fontSize: '2rem' }}></i>
                  <p className="text-muted mt-2 mb-0">{t('l.no-pending-complaints')}</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>{t('l.title')}</th>
                        <th>{t('l.category')}</th>
                        <th>{t('l.priority')}</th>
                        <th>{t('role.citizen')}</th>
                        <th>{t('l.date')}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {complaints.map(c => (
                        <tr key={c.id}>
                          <td className="text-muted">#{c.id}</td>
                          <td style={{ maxWidth: 180 }}>
                            <div className="text-truncate-2" title={c.title}>{c.title}</div>
                          </td>
                          <td><span className="badge bg-light text-dark border">{c.categoryName}</span></td>
                          <td><PriorityBadge priority={c.priority} /></td>
                          <td>
                            <div style={{ fontSize: '0.8rem' }}>{c.userName}</div>
                          </td>
                          <td className="text-muted" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                            {formatDate(c.createdAt).split(',')[0]}
                          </td>
                          <td>
                            <Link to={`/admin/complaints/${c.id}`} className="btn btn-sm btn-primary">
                              <i className="bi bi-pencil-square me-1"></i>{t('l.review')}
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
    charts: (
      <div className="col-lg-4" key="charts">
          <div className="card mb-4">
            <div className="card-header">
              <i className="bi bi-lightning text-warning me-2"></i>{t('l.quick-actions')}
            </div>
            <div className="card-body">
              <div className="d-grid gap-2">
                <Link to="/admin/complaints" className="btn btn-outline-primary text-start">
                  <i className="bi bi-clipboard-data me-2"></i>{t('l.manage-all-complaints')}
                </Link>
                <Link to="/admin/users" className="btn btn-outline-primary text-start">
                  <i className="bi bi-people me-2"></i>{t('l.manage-citizens')}
                </Link>
                <Link to="/admin/categories" className="btn btn-outline-primary text-start">
                  <i className="bi bi-tags me-2"></i>{t('l.manage-categories')}
                </Link>
              </div>
            </div>
          </div>

          <div className="card mb-4">
            <div className="card-header">
              <i className="bi bi-pie-chart text-primary me-2"></i>{t('l.status-summary')}
            </div>
            <div className="card-body">
              {stats && [
                { label: t('l.pending'),     val: stats.pendingComplaints,    total: stats.totalComplaints, color: '#d97706' },
                { label: t('l.in-progress'), val: stats.inProgressComplaints, total: stats.totalComplaints, color: '#0891b2' },
                { label: t('l.resolved'),    val: stats.resolvedComplaints,   total: stats.totalComplaints, color: '#16a34a' },
                { label: t('l.rejected'),    val: stats.rejectedComplaints,   total: stats.totalComplaints, color: '#dc2626' },
              ].map(item => {
                const pct = item.total > 0 ? Math.round((item.val / item.total) * 100) : 0;
                return (
                  <div key={item.label} className="mb-3">
                    <div className="d-flex justify-content-between mb-1">
                      <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>{item.label}</span>
                      <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{item.val} ({pct}%)</span>
                    </div>
                    <div className="progress" style={{ height: 6, borderRadius: 9999 }}>
                      <div className="progress-bar" style={{ width: `${pct}%`, background: item.color, borderRadius: 9999 }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {stats?.complaintsByCategory && Object.keys(stats.complaintsByCategory).length > 0 && (
            <div className="card">
              <div className="card-header">
                <i className="bi bi-tags text-primary me-2"></i>{t('l.by-category')}
              </div>
              <div className="card-body">
                {Object.entries(stats.complaintsByCategory).map(([name, count]) => (
                  <div key={name} className="d-flex justify-content-between align-items-center py-1">
                    <span style={{ fontSize: '0.8rem' }}>{name}</span>
                    <span className="badge bg-light text-dark border fw-semibold">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>
    ),
  };

  return (
    <Layout role="admin" title={t('l.admin-dashboard')} subtitle={t('x.adminSubtitle')}>
      {error && <div className="alert alert-danger">{error}</div>}

      <WidgetCustomizer order={layout.order} hidden={layout.hidden} labels={WIDGET_LABELS} onSaved={layout.setSaved} />
      <div className="row g-4">
        {layout.visible.map(id => WIDGETS[id])}
      </div>
    </Layout>
  );
}
