import SecureImage from '../../components/common/SecureImage';
import React, {useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge';
import { complaintAPI } from '../../api';
import TrackingExtras from '../../components/citizen/TrackingExtras';
import { formatDate, getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';
import ComplaintLocationCard from '../../components/map/ComplaintLocationCard';


export default function ComplaintTrack() {
  const { t } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const justCreated = location.state?.created;

  useEffect(() => {
    complaintAPI.getById(id)
      .then(res => setComplaint(res.data.data))
      .catch(err => setError(getErrorMessage(err, t)))
      .finally(() => setLoading(false));
  }, [id, t]);

  if (loading) return (
    <Layout role="citizen" title={t('l.complaint-details')}>
      <div className="d-flex justify-content-center py-5">
        <div className="spinner-border text-primary"></div>
      </div>
    </Layout>
  );

  if (error) return (
    <Layout role="citizen" title={t('l.complaint-details')}>
      <div className="alert alert-danger">{error}</div>
      <Link to="/citizen/complaints" className="btn btn-outline-secondary">
        <i className="bi bi-arrow-left me-2"></i>{t('l.back-to-list')}
      </Link>
    </Layout>
  );

  const stepOrder = ['PENDING', 'IN_PROGRESS', 'RESOLVED'];
  const currentStep = stepOrder.indexOf(complaint?.status);
  const isRejected  = complaint?.status === 'REJECTED' || complaint?.status === 'CLOSED';

  return (
    <Layout role="citizen" title={t('x.complaintNo', { id })} subtitle="Track your complaint status">
      {justCreated && (
        <div className="alert alert-success d-flex align-items-center gap-2 mb-4">
          <i className="bi bi-check-circle-fill"></i>
          <div>
            <strong>{t('l.complaint-submitted-successfully')}</strong> {t('l.we-ll-review-it-shortly')}
          </div>
        </div>
      )}

      <div className="d-flex gap-2 mb-4">
        <button className="btn btn-outline-secondary btn-sm" onClick={() => navigate(-1)}>
          <i className="bi bi-arrow-left me-1"></i>{t('l.back')}
        </button>
        <Link to="/citizen/complaints/new" className="btn btn-primary btn-sm">
          <i className="bi bi-plus-circle me-1"></i>{t('l.new-complaint')}
        </Link>
      </div>

      <div className="row g-4">
        {/* Left Column */}
        <div className="col-lg-8">
          {/* Main Details */}
          <div className="card mb-4">
            <div className="card-header d-flex justify-content-between align-items-center">
              <div className="d-flex align-items-center gap-2">
                <i className="bi bi-file-earmark-text text-primary"></i>
                <span>{t('l.complaint-details')}</span>
              </div>
              <div className="d-flex gap-2">
                <StatusBadge status={complaint.status} />
                <PriorityBadge priority={complaint.priority} />
              </div>
            </div>
            <div className="card-body">
              <h5 className="fw-bold mb-3">{complaint.title}</h5>
              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <div className="d-flex align-items-start gap-2">
                    <i className="bi bi-tags text-muted mt-1"></i>
                    <div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>{t('l.category')}</div>
                      <div className="fw-semibold">{complaint.categoryName}{complaint.subcategoryName ? ` / ${complaint.subcategoryName}` : ''}</div>
                    </div>
                  </div>
                </div>
                <div className="col-sm-6">
                  <div className="d-flex align-items-start gap-2">
                    <i className="bi bi-geo-alt text-muted mt-1"></i>
                    <div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>{t('l.location')}</div>
                      <div className="fw-semibold">{complaint.location}</div>
                    </div>
                  </div>
                </div>
                <div className="col-sm-6">
                  <div className="d-flex align-items-start gap-2">
                    <i className="bi bi-calendar text-muted mt-1"></i>
                    <div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>{t('l.submitted-on')}</div>
                      <div className="fw-semibold">{formatDate(complaint.createdAt)}</div>
                    </div>
                  </div>
                </div>
                {complaint.resolvedAt && (
                  <div className="col-sm-6">
                    <div className="d-flex align-items-start gap-2">
                      <i className="bi bi-check-circle text-success mt-1"></i>
                      <div>
                        <div className="text-muted" style={{ fontSize: '0.75rem' }}>{t('l.resolved-on')}</div>
                        <div className="fw-semibold text-success">{formatDate(complaint.resolvedAt)}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="mb-0">
                <div className="text-muted mb-1" style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>{t('l.description')}</div>
                <p className="mb-0" style={{ lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{complaint.description}</p>
              </div>
            </div>
          </div>

          {/* Admin Remarks */}
          {complaint.adminRemarks && (
            <div className="card mb-4">
              <div className="card-header">
                <i className="bi bi-chat-left-text text-info me-2"></i>{t('l.admin-remarks')}
              </div>
              <div className="card-body">
                <div className="d-flex gap-3">
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <i className="bi bi-shield-check"></i>
                  </div>
                  <div>
                    <div className="fw-semibold" style={{ fontSize: '0.85rem' }}>{t('l.admin-response')}</div>
                    <p className="mb-0 mt-1" style={{ whiteSpace: 'pre-wrap' }}>{complaint.adminRemarks}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Image */}
          {complaint.imageUrls && complaint.imageUrls.length > 0 && (
            <div className="card mb-4">
              <div className="card-header">
                <i className="bi bi-image text-primary me-2"></i>{t('l.photo-evidence')}
              </div>
              <div className="card-body">
                {complaint.imageUrls.map((url, i) => (
                  <SecureImage key={i} path={url} alt={t('x.evidenceN', { n: i + 1 })}
                    className="img-fluid rounded"
                    style={{ maxHeight: 300, objectFit: 'cover', border: '1px solid #e2e8f0' }}
                    />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="col-lg-4">
          <TrackingExtras complaint={complaint} onChange={setComplaint} />

          {/* Progress Tracker */}
          <div className="card mb-4">
            <div className="card-header">
              <i className="bi bi-bar-chart-steps text-primary me-2"></i>{t('l.progress')}
            </div>
            <div className="card-body">
              {isRejected ? (
                <div className="text-center py-2">
                  <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#fee2e2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>
                    <i className="bi bi-x-circle"></i>
                  </div>
                  <div className="fw-bold mt-2 text-danger">{t('status.' + complaint.status)}</div>
                  <small className="text-muted">{t('l.this-complaint-has-been-status', { status: t('status.' + complaint.status).toLowerCase() })}</small>
                </div>
              ) : (
                <div>
                  {[
                    { label: t('l.submitted'),    icon: 'bi-upload',       step: 0 },
                    { label: t('l.in-progress'),  icon: 'bi-arrow-repeat', step: 1 },
                    { label: t('l.resolved'),     icon: 'bi-check-circle', step: 2 },
                  ].map((s, i) => (
                    <div key={s.label} className="d-flex align-items-center gap-3 mb-3">
                      <div style={{
                        width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                        background: currentStep >= s.step ? '#2563eb' : '#f1f5f9',
                        color: currentStep >= s.step ? '#fff' : '#94a3b8',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.9rem',
                        boxShadow: currentStep === s.step ? '0 0 0 4px rgba(37,99,235,0.2)' : 'none',
                      }}>
                        <i className={`bi ${s.icon}`}></i>
                      </div>
                      <div>
                        <div className={`fw-semibold ${currentStep >= s.step ? 'text-primary' : 'text-muted'}`} style={{ fontSize: '0.875rem' }}>
                          {s.label}
                        </div>
                        {currentStep === s.step && (
                          <small className="text-primary">{t('l.current-status')}</small>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>


          {/* Location */}
          <ComplaintLocationCard complaint={complaint} showEmpty />

          {/* Status History */}
          <div className="card">
            <div className="card-header">
              <i className="bi bi-clock-history text-primary me-2"></i>{t('l.status-history')}
            </div>
            <div className="card-body">
              {(!complaint.statusHistory || complaint.statusHistory.length === 0) ? (
                <p className="text-muted text-center mb-0">{t('l.no-history-yet')}</p>
              ) : (
                <div className="timeline">
                  {complaint.statusHistory.map((h, i) => (
                    <div key={h.id} className="timeline-item">
                      <div className="timeline-dot" style={{
                        background: h.newStatus === 'RESOLVED' ? '#16a34a'
                                  : h.newStatus === 'REJECTED' ? '#dc2626'
                                  : h.newStatus === 'IN_PROGRESS' ? '#2563eb' : '#f59e0b'
                      }}></div>
                      <div className="timeline-content">
                        <div className="d-flex justify-content-between align-items-start">
                          <div className="fw-semibold" style={{ fontSize: '0.8rem' }}>
                            {h.oldStatus ? `${h.oldStatus} → ${h.newStatus}` : h.newStatus}
                          </div>
                        </div>
                        {h.remarks && <p className="mb-1 mt-1" style={{ fontSize: '0.8rem', color: '#475569' }}>{h.remarks}</p>}
                        <div className="timeline-date">
                          <i className="bi bi-person me-1"></i>{h.changedBy} &bull; {formatDate(h.changedAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
