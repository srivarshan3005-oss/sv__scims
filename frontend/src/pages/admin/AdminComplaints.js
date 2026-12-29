import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge';
import { adminComplaintAPI, categoryAPI, departmentAPI } from '../../api';
import { formatDate, getErrorMessage, STATUS_OPTIONS } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';
import BulkBar from '../../components/common/BulkBar';
import SavedFilters from '../../components/common/SavedFilters';

export default function AdminComplaints() {
  const { t } = useI18n();
    const [searchParams] = useSearchParams();
    const [complaints, setComplaints]       = useState([]);
    const [categories, setCategories]       = useState([]);
    const [loading, setLoading]             = useState(true);
    const [error, setError]                 = useState('');
    const [page, setPage]                   = useState(0);
    const [totalPages, setTotalPages]       = useState(0);
    const [totalElements, setTotalElements] = useState(0);
    const [filters, setFilters] = useState({
        status:     searchParams.get('status') || '',
        categoryId: '',
        search:     '',
        priority:   '',
        from:       '',
        to:         '',
        archived:   false,
        departmentId: '',
    });
    const [searchInput, setSearchInput] = useState('');
    const [selected, setSelected] = useState([]);
    const [departments, setDepartments] = useState([]);
    const PAGE_SIZE = 10;

    useEffect(() => {
        categoryAPI.getActive()
            .then(r => setCategories(r.data.data || []))
            .catch(() => {});
        departmentAPI.getActive().then(r => setDepartments(r.data.data || [])).catch(() => {});
    }, []);

    const fetchComplaints = useCallback(async (p = 0) => {
        setLoading(true);
        try {
            const params = { page: p, size: PAGE_SIZE };
            if (filters.status)     params.status     = filters.status;
            /**
             * categoryId from <select> value is a string (e.g. "3").
             * Backend expects a Long. Convert to Number so Axios serialises it
             * as a plain integer in the query string, e.g. ?categoryId=3
             * not ?categoryId=3 (string would also work in QS but Number is correct).
             * More importantly, ensure we only send it when genuinely selected.
             */
            if (filters.categoryId) params.categoryId = Number(filters.categoryId);
            if (filters.search)     params.search     = filters.search;
            if (filters.priority)   params.priority   = filters.priority;
            if (filters.from)       params.from       = filters.from;
            if (filters.to)         params.to         = filters.to;
            if (filters.archived)   params.archived   = true;
            if (filters.departmentId) params.departmentId = Number(filters.departmentId);
            const res = await adminComplaintAPI.getAll(params);
            const data = res.data.data;
            setComplaints(data.content || []);
            setSelected([]);
            setTotalPages(data.totalPages);
            setTotalElements(data.totalElements);
            setPage(p);
        } catch (err) {
            setError(getErrorMessage(err, t));
        } finally {
            setLoading(false);
        }
    }, [filters, t]);

    useEffect(() => { fetchComplaints(0); }, [fetchComplaints]);

    const handleFilterChange = (key, value) => {
        setFilters(f => ({ ...f, [key]: value }));
    };

    const handleSearch = (e) => {
        e.preventDefault();
        setFilters(f => ({ ...f, search: searchInput }));
    };

    const handleReset = () => {
        setFilters({ status: '', categoryId: '', search: '', priority: '', from: '', to: '', archived: false, departmentId: '' });
        setSearchInput('');
    };

    return (
        <Layout role="admin" title={t('l.manage-complaints')} subtitle={t('lst.total', { n: totalElements })}>
            {error && (
                <div className="alert alert-danger alert-dismissible">
                    {error}
                    <button className="btn-close" onClick={() => setError('')}></button>
                </div>
            )}

            {/* Filters */}
            <div className="card mb-4">
                <div className="card-body py-3">
                    <div className="row g-2 align-items-end">
                        <div className="col-md-3">
                            <label className="form-label mb-1" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                {t('l.status')}
                            </label>
                            <select
                                className="form-select form-select-sm"
                                value={filters.status}
                                onChange={e => handleFilterChange('status', e.target.value)}
                            >
                                {STATUS_OPTIONS.map(o => (
                                    <option key={o.value} value={o.value}>{o.value ? t('status.' + o.value) : t('common.allStatuses')}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-md-3">
                            <label className="form-label mb-1" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                {t('l.category')}
                            </label>
                            <select
                                className="form-select form-select-sm"
                                value={filters.categoryId}
                                onChange={e => handleFilterChange('categoryId', e.target.value)}
                            >
                                <option value="">{t('l.all-categories')}</option>
                                {categories.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-md-4">
                            <label className="form-label mb-1" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                {t('l.search')}
                            </label>
                            <form onSubmit={handleSearch} className="d-flex gap-1">
                                <input
                                    type="search" data-shortcut-search className="form-control form-control-sm"
                                    placeholder={t('l.search-by-title-or-location')}
                                    value={searchInput}
                                    onChange={e => setSearchInput(e.target.value)}
                                />
                                <button type="submit" className="btn btn-sm btn-primary px-3">
                                    <i className="bi bi-search"></i>
                                </button>
                            </form>
                        </div>
                        <div className="col-md-2">
                            <button className="btn btn-sm btn-outline-secondary w-100" onClick={handleReset}>
                                <i className="bi bi-arrow-counterclockwise me-1"></i>{t('l.reset')}
                            </button>
                        </div>
                    </div>
                    <div className="row g-2 align-items-end mt-1">
                        <div className="col-6 col-md-2">
                            <select className="form-select form-select-sm" value={filters.priority} onChange={e => handleFilterChange('priority', e.target.value)} aria-label={t('common.priority')}>
                                <option value="">{t('common.allPriorities')}</option>
                                {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map(p => <option key={p} value={p}>{t('priority.' + p)}</option>)}
                            </select>
                        </div>
                        <div className="col-6 col-md-3">
                            <select className="form-select form-select-sm" value={filters.departmentId} onChange={e => handleFilterChange('departmentId', e.target.value)} aria-label={t('common.department')}>
                                <option value="">{t('common.allDepartments')}</option>
                                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                            </select>
                        </div>
                        <div className="col-6 col-md-2">
                            <input type="date" className="form-control form-control-sm" value={filters.from} max={filters.to || undefined} onChange={e => handleFilterChange('from', e.target.value)} aria-label={t('lst.from')} title={t('lst.from')} />
                        </div>
                        <div className="col-6 col-md-2">
                            <input type="date" className="form-control form-control-sm" value={filters.to} min={filters.from || undefined} onChange={e => handleFilterChange('to', e.target.value)} aria-label={t('lst.to')} title={t('lst.to')} />
                        </div>
                        <div className="col-auto">
                            <div className="form-check mb-0">
                                <input className="form-check-input" type="checkbox" id="flt-archived" checked={filters.archived} onChange={e => handleFilterChange('archived', e.target.checked)} />
                                <label className="form-check-label small" htmlFor="flt-archived">{t('lst.archived')}</label>
                            </div>
                        </div>
                    </div>
                    <div className="mt-2">
                        <SavedFilters scope="ADMIN_COMPLAINTS" current={filters} onApply={f => { setFilters({ status: '', categoryId: '', search: '', priority: '', from: '', to: '', archived: false, departmentId: '', ...f }); setSearchInput(f.search || ''); }} />
                    </div>
                </div>
            </div>

            <BulkBar role="admin" selectedIds={selected} onClear={() => setSelected([])} onDone={() => fetchComplaints(page)} />

            {/* Table */}
            <div className="card">
                <div className="card-body p-0">
                    {loading ? (
                        <div className="d-flex justify-content-center py-5">
                            <div className="spinner-border text-primary"></div>
                        </div>
                    ) : complaints.length === 0 ? (
                        <div className="text-center py-5">
                            <i className="bi bi-inbox" style={{ fontSize: '3rem', color: '#cbd5e1' }}></i>
                            <p className="text-muted mt-2">{t('l.no-complaints-found')}</p>
                            <button className="btn btn-sm btn-outline-secondary" onClick={handleReset}>
                                {t('l.clear-filters')}
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="table-responsive">
                                <table className="table table-hover mb-0">
                                    <thead>
                                        <tr>
                                            <th style={{ width: 36 }}><input type="checkbox" className="form-check-input" aria-label={t('lst.selectAll')} checked={complaints.length > 0 && complaints.every(c => selected.includes(c.id))} onChange={e => setSelected(e.target.checked ? complaints.map(c => c.id) : [])} /></th>
                                            <th>{t('l.id')}</th>
                                            <th>{t('l.title-location')}</th>
                                            <th>{t('l.category')}</th>
                                            <th>{t('l.priority')}</th>
                                            <th>{t('l.status')}</th>
                                            <th>{t('role.citizen')}</th>
                                            <th>{t('l.submitted')}</th>
                                            <th>{t('l.action')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {complaints.map(c => (
                                            <tr key={c.id}>
                                                <td><input type="checkbox" className="form-check-input" aria-label={t('lst.selectOne', { id: c.id })} checked={selected.includes(c.id)} onChange={e => setSelected(sel => (e.target.checked ? [...sel, c.id] : sel.filter(x => x !== c.id)))} /></td>
                                                <td className="text-muted fw-semibold">#{c.id}{c.archivedAt && <span className="badge text-bg-secondary ms-1">{t('lst.archivedBadge')}</span>}</td>
                                                <td style={{ maxWidth: 200 }}>
                                                    <div className="text-truncate-2 fw-semibold" title={c.title}>
                                                        {c.title}
                                                    </div>
                                                    <small className="text-muted d-block text-truncate">
                                                        <i className="bi bi-geo-alt me-1"></i>{c.location}
                                                    </small>
                                                </td>
                                                <td>
                                                    <span className="badge bg-light text-dark border">
                                                        {c.categoryName}
                                                    </span>
                                                </td>
                                                <td><PriorityBadge priority={c.priority} /></td>
                                                <td><StatusBadge status={c.status} /></td>
                                                <td>
                                                    <div style={{ fontSize: '0.8rem', fontWeight: 500 }}>
                                                        {c.userName}
                                                    </div>
                                                    <small className="text-muted">{c.userEmail}</small>
                                                </td>
                                                <td className="text-muted" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                                                    {formatDate(c.createdAt).split(',')[0]}
                                                </td>
                                                <td>
                                                    <Link
                                                        to={`/admin/complaints/${c.id}`}
                                                        className="btn btn-sm btn-primary"
                                                    >
                                                        <i className="bi bi-eye me-1"></i>{t('l.view')}
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {totalPages > 1 && (
                                <div className="d-flex justify-content-between align-items-center px-3 py-2 border-top">
                                    <small className="text-muted">
                                        {t('l.page-page-of-total-count-complaints', { page: page + 1, total: totalPages, count: totalElements })}
                                    </small>
                                    <nav>
                                        <ul className="pagination pagination-sm mb-0">
                                            <li className={`page-item ${page === 0 ? 'disabled' : ''}`}>
                                                <button className="page-link" onClick={() => fetchComplaints(page - 1)}>
                                                    <i className="bi bi-chevron-left"></i>
                                                </button>
                                            </li>
                                            {[...Array(Math.min(totalPages, 7))].map((_, i) => {
                                                // For large page counts, only show a window of pages around current
                                                const pageNum = totalPages <= 7 ? i : Math.max(0, page - 3) + i;
                                                if (pageNum >= totalPages) return null;
                                                return (
                                                    <li key={pageNum} className={`page-item ${page === pageNum ? 'active' : ''}`}>
                                                        <button className="page-link" onClick={() => fetchComplaints(pageNum)}>
                                                            {pageNum + 1}
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                            <li className={`page-item ${page >= totalPages - 1 ? 'disabled' : ''}`}>
                                                <button className="page-link" onClick={() => fetchComplaints(page + 1)}>
                                                    <i className="bi bi-chevron-right"></i>
                                                </button>
                                            </li>
                                        </ul>
                                    </nav>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </Layout>
    );
}
