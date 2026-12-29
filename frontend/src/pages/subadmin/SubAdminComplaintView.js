import SecureImage from '../../components/common/SecureImage';
import React, {useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import AssignPanel from '../../components/common/AssignPanel';
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge';
import { subAdminComplaintAPI } from '../../api';
import { formatDate, getErrorMessage, STATUS_OPTIONS } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';
import ComplaintLocationCard from '../../components/map/ComplaintLocationCard';


const UPDATE_STATUS_OPTIONS = STATUS_OPTIONS.filter(o => o.value !== '');

export default function SubAdminComplaintView() {
  const { t } = useI18n();
    const { id } = useParams();
    const navigate = useNavigate();
    const [complaint, setComplaint]   = useState(null);
    const [loading, setLoading]       = useState(true);
    const [error, setError]           = useState('');
    const [success, setSuccess]       = useState('');
    const [statusForm, setStatusForm] = useState({ status: '', remarks: '' });
    const [updating, setUpdating]     = useState(false);
    const [formError, setFormError]   = useState('');

    const fetchComplaint = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await subAdminComplaintAPI.getById(id);
            const data = res.data.data;
            setComplaint(data);
            setStatusForm({ status: data.status || '', remarks: data.adminRemarks || '' });
        } catch (err) {
            setError(getErrorMessage(err, t));
        } finally {
            setLoading(false);
        }
    }, [id, t]);

    useEffect(() => { fetchComplaint(); }, [fetchComplaint]);

    const handleStatusUpdate = async (e) => {
        e.preventDefault();
        if (!statusForm.status) { setFormError(t('l.please-select-a-status')); return; }
        setUpdating(true);
        setFormError('');
        try {
            const res = await subAdminComplaintAPI.updateStatus(id, {
                status:  statusForm.status,
                remarks: statusForm.remarks,
            });
            const updated = res.data.data;
            setComplaint(updated);
            setStatusForm(f => ({ ...f, status: updated.status }));
            setSuccess(t('l.status-updated-successfully'));
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setFormError(getErrorMessage(err, t));
        } finally {
            setUpdating(false);
        }
    };

    if (loading) return (
        <Layout role="subadmin" title={t('l.complaint-details')}>
            <div className="d-flex justify-content-center py-5">
                <div className="spinner-border text-primary"></div>
            </div>
        </Layout>
    );

    if (error && !complaint) return (
        <Layout role="subadmin" title={t('l.complaint-details')}>
            <div className="alert alert-danger">{error}</div>
            <Link to="/subadmin/complaints" className="btn btn-outline-secondary">
                <i className="bi bi-arrow-left me-2"></i>{t('l.back')}
            </Link>
        </Layout>
    );

    return (
        <Layout role="subadmin" title={t('x.complaintNo', { id })} subtitle="Review and update status">
            {success && (
                <div className="alert alert-success alert-dismissible">
                    <i className="bi bi-check-circle me-2"></i>{success}
                    <button className="btn-close" onClick={() => setSuccess('')}></button>
                </div>
            )}
            {error && <div className="alert alert-warning">{error}</div>}

            <div className="d-flex gap-2 mb-4">
                <button className="btn btn-outline-secondary btn-sm" onClick={() => navigate(-1)}>
                    <i className="bi bi-arrow-left me-1"></i>{t('l.back')}
                </button>
                <Link to="/subadmin/complaints" className="btn btn-outline-secondary btn-sm">
                    <i className="bi bi-list-ul me-1"></i>{t('l.all-complaints')}
                </Link>
            </div>

            <div className="row g-4">
                {/* Left column */}
                <div className="col-lg-8">
                    <div className="card mb-4">
                        <div className="card-header d-flex justify-content-between align-items-center">
                            <div>
                                <i className="bi bi-file-earmark-text text-primary me-2"></i>
                                {t('l.complaint-details')}
                            </div>
                            <div className="d-flex gap-2">
                                <StatusBadge status={complaint.status} />
                                <PriorityBadge priority={complaint.priority} />
                            </div>
                        </div>
                        <div className="card-body">
                            <h5 className="fw-bold mb-3">{complaint.title}</h5>
                            <div className="row g-3 mb-4">
                                {[
                                    { label: t('l.category'),     val: complaint.subcategoryName ? `${complaint.categoryName} / ${complaint.subcategoryName}` : complaint.categoryName,                            icon: 'bi-tags' },
                                    { label: t('l.department'),   val: complaint.departmentName,                          icon: 'bi-diagram-3' },
                                    { label: t('l.location'),     val: complaint.location,                                icon: 'bi-geo-alt' },
                                    { label: t('l.submitted-by'), val: `${complaint.userName} (${complaint.userEmail})`, icon: 'bi-person' },
                                    { label: t('l.submitted-on'), val: formatDate(complaint.createdAt),                  icon: 'bi-calendar' },
                                    complaint.resolvedAt
                                        ? { label: t('l.resolved-on'), val: formatDate(complaint.resolvedAt), icon: 'bi-check-circle' }
                                        : null,
                                ].filter(Boolean).map(item => (
                                    <div key={item.label} className="col-sm-6">
                                        <div className="d-flex align-items-start gap-2">
                                            <i className={`bi ${item.icon} text-muted mt-1`}></i>
                                            <div>
                                                <div className="text-muted" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                    {item.label}
                                                </div>
                                                <div className="fw-semibold" style={{ fontSize: '0.9rem' }}>{item.val}</div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div>
                                <div className="text-muted mb-1" style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    {t('l.description')}
                                </div>
                                <p className="mb-0" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                                    {complaint.description}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Image */}
                    {complaint.imageUrls?.length > 0 && (
                        <div className="card mb-4">
                            <div className="card-header">
                                <i className="bi bi-image text-primary me-2"></i>{t('l.photo-evidence')}
                            </div>
                            <div className="card-body">
                                {complaint.imageUrls.map((url, i) => (
                                    <SecureImage key={i} path={url} alt={t('l.evidence')}
                                        className="img-fluid rounded"
                                        style={{ maxHeight: 350, objectFit: 'cover', border: '1px solid #e2e8f0' }}
                                        />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Location */}
          <ComplaintLocationCard complaint={complaint} />

          {/* Status History */}
                    <div className="card">
                        <div className="card-header">
                            <i className="bi bi-clock-history text-primary me-2"></i>{t('l.status-history')}
                        </div>
                        <div className="card-body">
                            {!complaint.statusHistory?.length ? (
                                <p className="text-muted mb-0">{t('l.no-history')}</p>
                            ) : (
                                <div className="timeline">
                                    {complaint.statusHistory.map(h => (
                                        <div key={h.id} className="timeline-item">
                                            <div className="timeline-dot" style={{
                                                background: h.newStatus === 'RESOLVED' ? '#16a34a'
                                                          : h.newStatus === 'REJECTED' ? '#dc2626'
                                                          : h.newStatus === 'IN_PROGRESS' ? '#2563eb' : '#f59e0b',
                                            }}></div>
                                            <div className="timeline-content">
                                                <div className="fw-semibold" style={{ fontSize: '0.82rem' }}>
                                                    {h.oldStatus ? `${h.oldStatus} → ` : ''}
                                                    <strong>{h.newStatus}</strong>
                                                </div>
                                                {h.remarks && (
                                                    <p className="mb-1 mt-1" style={{ fontSize: '0.8rem', color: '#475569' }}>
                                                        {h.remarks}
                                                    </p>
                                                )}
                                                <div className="timeline-date">
                                                    <i className="bi bi-shield me-1"></i>
                                                    {h.changedBy} &bull; {formatDate(h.changedAt)}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right column — update panel */}
                <div className="col-lg-4">
                    <AssignPanel complaint={complaint} onChange={setComplaint} />
                    <div className="card">
                        <div className="card-header">
                            <i className="bi bi-pencil-square text-primary me-2"></i>{t('l.update-status')}
                        </div>
                        <div className="card-body">
                            {formError && (
                                <div className="alert alert-danger py-2">{formError}</div>
                            )}
                            <form onSubmit={handleStatusUpdate}>
                                <div className="mb-3">
                                    <label className="form-label fw-semibold">
                                        {t('l.new-status')} <span className="text-danger">*</span>
                                    </label>
                                    <select
                                        className="form-select"
                                        value={statusForm.status}
                                        onChange={e => setStatusForm(f => ({ ...f, status: e.target.value }))}
                                        required
                                    >
                                        <option value="" disabled>{t('l.select-status')}</option>
                                        {UPDATE_STATUS_OPTIONS.map(o => (
                                            <option key={o.value} value={o.value}>{o.value ? t('status.' + o.value) : t('common.allStatuses')}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="mb-3">
                                    <label className="form-label fw-semibold">{t('l.remarks')}</label>
                                    <textarea
                                        rows={4} className="form-control"
                                        placeholder={t('l.add-remarks-actions-taken-or-instructions-for-th')}
                                        value={statusForm.remarks}
                                        onChange={e => setStatusForm(f => ({ ...f, remarks: e.target.value }))}
                                    />
                                </div>
                                <button type="submit" className="btn btn-primary w-100" disabled={updating}>
                                    {updating
                                        ? <><span className="spinner-border spinner-border-sm me-2"></span>{t('l.updating')}</>
                                        : <><i className="bi bi-check2 me-2"></i>{t('l.update-status')}</>}
                                </button>
                            </form>

                            <hr />
                            <div style={{ background: 'var(--glass)', borderRadius: '0.5rem', padding: '0.75rem' }}>
                                <div className="text-muted mb-2" style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                                    {t('l.citizen-info')}
                                </div>
                                <div className="d-flex align-items-center gap-2 mb-1">
                                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#7c3aed', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.9rem', flexShrink: 0 }}>
                                        {complaint.userName?.[0]?.toUpperCase()}
                                    </div>
                                    <div>
                                        <div className="fw-semibold" style={{ fontSize: '0.85rem' }}>
                                            {complaint.userName}
                                        </div>
                                        <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                                            {complaint.userEmail}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </Layout>
    );
}
