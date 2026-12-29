import axios from 'axios';

/**
 * baseURL is '/api' — CRA proxy in package.json rewrites it to
 * http://localhost:8080/api, matching Spring's context-path=/api.
 *
 * package.json proxy: "http://localhost:8080" (no /api suffix)
 * axios baseURL:      "/api"
 * Final URL:          http://localhost:8080/api/...  ✓
 */
// Local dev: '/api' via CRA proxy. Static hosting (GitHub Pages): set REACT_APP_API_URL to a reachable backend.
const API_BASE = process.env.REACT_APP_API_URL || '/api';

const api = axios.create({
    baseURL: API_BASE,
    timeout: 30000,
    headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach JWT token ──────────────────────────────────
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// ── Response interceptor: refresh the access token once on 401, then fall back to sign-out ──
let refreshInFlight = null;   // one refresh at a time in this tab; parallel 401s share it

// Auth calls whose 401 must never trigger a refresh. logout-all is NOT listed: it needs a valid access token.
const NO_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/forgot-password', '/auth/reset-password', '/auth/enroll', '/auth/bootstrap-admin', '/auth/verify-email'];

const clearSession = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
};

// Refresh tokens are single-use, so tabs must not spend the same one twice. The Web Locks API
// serialises tabs where the browser has it; inside the lock we re-read what another tab stored.
const withTabLock = (fn) => (navigator.locks?.request ? navigator.locks.request('scims-refresh', fn) : fn());

const refreshAccessToken = (staleToken) => withTabLock(async () => {
    const current = localStorage.getItem('token');
    if (current && current !== staleToken) return current;          // somebody already refreshed
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) return null;
    const res = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken }, { timeout: 30000 });
    if (localStorage.getItem('refreshToken') !== refreshToken) return null;   // signed out meanwhile
    const d = res.data.data;
    localStorage.setItem('token', d.token);
    if (d.refreshToken) localStorage.setItem('refreshToken', d.refreshToken);
    return d.token;
});

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const original = error.config;
        const url = original?.url || '';
        if (error.response?.status !== 401) return Promise.reject(error);

        if (original && !original._retried && !NO_REFRESH.includes(url) && localStorage.getItem('refreshToken')) {
            original._retried = true;
            const stale = String(original.headers?.Authorization || '').replace('Bearer ', '');
            let token = null;
            try {
                if (!refreshInFlight) {
                    refreshInFlight = refreshAccessToken(stale).finally(() => { refreshInFlight = null; });
                }
                token = await refreshInFlight;
            } catch (refreshError) {
                const status = refreshError.response?.status;
                // A network error or server fault does not mean the session is invalid: keep it.
                if (!status || status === 429 || status >= 500) return Promise.reject(error);
            }
            if (token) {
                original.headers.Authorization = `Bearer ${token}`;
                return api(original);
            }
        }

        clearSession();
        // Avoid redirect loop if already on /login; remember why so the login page can explain it
        if (!window.location.pathname.includes('/login')) {
            try { sessionStorage.setItem('scims.sessionExpired', '1'); } catch (e) { /* storage unavailable */ }
            window.location.href = `${process.env.PUBLIC_URL || ''}/${sessionStorage.getItem('scims.portal') || 'citizen'}/login`;
        }
        return Promise.reject(error);
    }
);

// ============================================================
// AUTH
// ============================================================
export const authAPI = {
    login:    (data) => api.post('/auth/login',    data),
    register: (data) => api.post('/auth/register', data),
    forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
    resetPassword:  (token, newPassword) => api.post('/auth/reset-password', { token, newPassword }),
    verifyEmail:    (token) => api.post('/auth/verify-email', { token }),
    checkInvitation: (token) => api.get('/auth/enroll/check', { params: { token } }),
    enroll:         (data) => api.post('/auth/enroll', data),
    bootstrapStatus: () => api.get('/auth/bootstrap-status'),
    bootstrapAdmin: (data) => api.post('/auth/bootstrap-admin', data),
    logout:    (refreshToken) => api.post('/auth/logout', { refreshToken }),
    logoutAll: () => api.post('/auth/logout-all'),
};

// ============================================================
// CITIZEN — COMPLAINTS
// ============================================================
export const complaintAPI = {
    /**
     * For multipart/form-data, pass the FormData directly.
     * When axios receives a FormData it automatically sets the correct
     * Content-Type header including the multipart boundary string.
     * We must NOT set Content-Type manually — doing so omits the boundary
     * and the server cannot parse the parts. Setting it to undefined lets
     * axios override it correctly.
     */
    create: (formData) =>
        api.post('/citizen/complaints', formData, {
            headers: { 'Content-Type': undefined },
        }),
    getMyComplaints: (page = 0, size = 10) =>
        api.get(`/citizen/complaints?page=${page}&size=${size}`),
    getById: (id) => api.get(`/citizen/complaints/${id}`),
    myMap:   (limit = 500) => api.get(`/citizen/complaints/map?limit=${limit}`),
    delete:  (id) => api.delete(`/citizen/complaints/${id}`),
};

// ============================================================
// CITIZEN — PROFILE & DASHBOARD
// ============================================================
export const profileAPI = {
    get:          ()         => api.get('/citizen/profile'),
    update:       (data)     => api.put('/citizen/profile', data),
    /**
     * Same multipart fix — let axios set the Content-Type with boundary.
     */
    uploadImage:  (formData) =>
        api.post('/citizen/profile/image', formData, {
            headers: { 'Content-Type': undefined },
        }),
    getDashboard: () => api.get('/citizen/dashboard'),
};

// ============================================================
// ADMIN — COMPLAINTS
// ============================================================
export const adminComplaintAPI = {
    getAll:       (params)   => api.get('/admin/complaints', { params }),
    getById:      (id)       => api.get(`/admin/complaints/${id}`),
    updateStatus: (id, data) => api.patch(`/admin/complaints/${id}/status`, data),
    delete:       (id)       => api.delete(`/admin/complaints/${id}`),
};

// ============================================================
// ADMIN — USERS
// ============================================================
export const adminUserAPI = {
    getDashboard:  ()         => api.get('/admin/dashboard'),
    getAll:        (params)   => api.get('/admin/users', { params }),
    getById:       (id)       => api.get(`/admin/users/${id}`),
    toggleStatus:  (id)       => api.patch(`/admin/users/${id}/toggle-status`),
    delete:        (id)       => api.delete(`/admin/users/${id}`),
};

// ============================================================
// CATEGORIES
// ============================================================
export const categoryAPI = {
    getActive: ()         => api.get('/categories/active'),
    getAll:    ()         => api.get('/categories'),
    create:    (data)     => api.post('/categories', data),
    update:    (id, data) => api.put(`/categories/${id}`, data),
    toggle:    (id)       => api.patch(`/categories/${id}/toggle`),
    delete:    (id)       => api.delete(`/categories/${id}`),
    subcategories:      (categoryId) => api.get('/categories/subcategories', { params: { categoryId } }),
    allSubcategories:   (id)         => api.get(`/categories/${id}/subcategories`),
    createSubcategory:  (id, name)   => api.post(`/categories/${id}/subcategories`, { name }),
    updateSubcategory:  (subId, data) => api.put(`/categories/subcategories/${subId}`, data),
};

// ============================================================
// SUPER ADMIN — DEPARTMENTS
// ============================================================
export const departmentAPI = {
    getAll:    ()         => api.get('/admin/departments'),
    getActive: ()         => api.get('/admin/departments/active'),
    getById:   (id)       => api.get(`/admin/departments/${id}`),
    create:    (data)     => api.post('/admin/departments', data),
    update:    (id, data) => api.put(`/admin/departments/${id}`, data),
    toggle:    (id)       => api.patch(`/admin/departments/${id}/toggle`),
    delete:    (id)       => api.delete(`/admin/departments/${id}`),
};

// ============================================================
// SUPER ADMIN — SUB ADMINS
// ============================================================
export const subAdminAPI = {
    getAll:       (params)   => api.get('/admin/subadmins', { params }),
    getById:      (id)       => api.get(`/admin/subadmins/${id}`),
    create:       (data)     => api.post('/admin/subadmins', data),
    update:       (id, data) => api.put(`/admin/subadmins/${id}`, data),
    toggleStatus: (id)       => api.patch(`/admin/subadmins/${id}/toggle-status`),
    delete:       (id)       => api.delete(`/admin/subadmins/${id}`),
};

// ============================================================
// SUB ADMIN — DEPARTMENT-SCOPED COMPLAINTS & DASHBOARD
// ============================================================
export const subAdminComplaintAPI = {
    getDashboard: ()         => api.get('/subadmin/dashboard'),
    getAll:       (params)   => api.get('/subadmin/complaints', { params }),
    getById:      (id)       => api.get(`/subadmin/complaints/${id}`),
    updateStatus: (id, data) => api.patch(`/subadmin/complaints/${id}/status`, data),
};

// ============================================================
// NOTIFICATIONS, REPORTS, SLA, AUDIT, EVIDENCE
// ============================================================
export const notificationAPI = {
    list:        (page = 0, size = 20) => api.get('/notifications', { params: { page, size } }),
    unreadCount: ()                    => api.get('/notifications/unread-count'),
    markRead:    (id)                  => api.patch(`/notifications/${id}/read`),
    markAllRead: ()                    => api.patch('/notifications/read-all'),
};

export const reportAPI = {
    adminSummary:  (params) => api.get('/admin/reports/summary', { params }),
    subSummary:    (params) => api.get('/subadmin/reports/summary', { params }),
    adminCsv:      (params) => api.get('/admin/reports/complaints.csv', { params, responseType: 'blob' }),
    adminExtras:   (params) => api.get('/admin/reports/extras', { params }),
    subExtras:     (params) => api.get('/subadmin/reports/extras', { params }),
    subCsv:        (params) => api.get('/subadmin/reports/complaints.csv', { params, responseType: 'blob' }),
    escalations:   (page = 0, size = 20) => api.get('/admin/reports/escalations', { params: { page, size } }),
};

export const slaAPI = {
    list:   ()     => api.get('/admin/sla-policies'),
    save:   (data) => api.put('/admin/sla-policies', data),
    remove: (id)   => api.delete(`/admin/sla-policies/${id}`),
};

export const auditAPI = {
    list: (params) => api.get('/admin/audit', { params }),
};

export const citizenActionAPI = {
    reopen:   (id, reason)  => api.patch(`/citizen/complaints/${id}/reopen`, { reason }),
    confirm:  (id)          => api.patch(`/citizen/complaints/${id}/confirm`),
    feedback: (id, rating, comment) => api.post(`/citizen/complaints/${id}/feedback`, { rating, comment }),
    similar:  (data)        => api.post('/citizen/complaints/similar', data),
};

export const subAdminActionAPI = {
    team:    ()               => api.get('/subadmin/team'),
    assign:  (id, assigneeId) => api.patch(`/subadmin/complaints/${id}/assign`, { assigneeId }),
    similar: (id)             => api.get(`/subadmin/complaints/${id}/similar`),
};

// ============================================================
// MAP, AREA ANALYTICS, BULK ACTIONS (role is 'admin' or 'subadmin')
// ============================================================
export const mapAPI = {
    points: (role, params) => api.get(`/${role}/map/complaints`, { params }),
    areas:  (role, params) => api.get(`/${role}/analytics/areas`, { params }),
};

export const bulkAPI = {
    status: (role, data) => api.patch(`/${role}/complaints/bulk/status`, data),
    assign: (role, data) => api.patch(`/${role}/complaints/bulk/assign`, data),
};

// ============================================================
// COMMUNITY: announcements, surveys, saved filters, dashboard layout, retention, public data
// ============================================================
export const announcementAPI = {
    active:  ()         => api.get('/announcements/active'),
    adminList: ()       => api.get('/admin/announcements'),
    create:  (data)     => api.post('/admin/announcements', data),
    update:  (id, data) => api.put(`/admin/announcements/${id}`, data),
    publish: (id, published) => api.patch(`/admin/announcements/${id}/publish`, null, { params: { published } }),
    remove:  (id)       => api.delete(`/admin/announcements/${id}`),
};

export const surveyAPI = {
    adminList:  ()          => api.get('/admin/surveys'),
    create:     (data)      => api.post('/admin/surveys', data),
    setStatus:  (id, status) => api.patch(`/admin/surveys/${id}/status`, { status }),
    results:    (id)        => api.get(`/admin/surveys/${id}/results`),
    remove:     (id)        => api.delete(`/admin/surveys/${id}`),
    open:       ()          => api.get('/citizen/surveys'),
    get:        (id)        => api.get(`/citizen/surveys/${id}`),
    submit:     (id, answers) => api.post(`/citizen/surveys/${id}/responses`, { answers }),
};

export const filterAPI = {
    list:   (scope)             => api.get('/me/filters', { params: { scope } }),
    save:   (scope, name, filter) => api.post('/me/filters', { scope, name, filter }),
    remove: (id)                => api.delete(`/me/filters/${id}`),
};

export const layoutAPI = {
    get:   ()      => api.get('/me/dashboard-layout'),
    save:  (data)  => api.put('/me/dashboard-layout', data),
    reset: ()      => api.delete('/me/dashboard-layout'),
};

export const retentionAPI = {
    preview: (olderThanDays) => api.get('/admin/retention/preview', { params: { olderThanDays } }),
    archive: (olderThanDays) => api.post('/admin/retention/archive', { olderThanDays, confirm: true }),
    restore: (id)            => api.post(`/admin/retention/restore/${id}`),
};

export const publicAPI = {
    announcements: () => api.get('/public/announcements'),
    areaSummary:   () => api.get('/public/area-summary'),
};

/** Protected images need the Authorization header, so they are fetched as blobs. */
export const fetchBlobUrl = async (path) => {
    const res = await api.get(path, { responseType: 'blob' });
    return URL.createObjectURL(res.data);
};

export const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    a.remove(); URL.revokeObjectURL(url);
};

export default api;


// ============================================================
// ACCOUNT (every signed-in role), INVITATIONS, DRAFTS, SERVICE AREAS, GEO
// ============================================================
export const accountAPI = {
    profile:       () => api.get('/account/profile'),
    updateProfile: (data) => api.put('/account/profile', data),
    changePassword: (currentPassword, newPassword) => api.put('/account/password', { currentPassword, newPassword }),
    changeEmail:   (password, newEmail) => api.post('/account/email/change', { password, newEmail }),
    verifyRequest: () => api.post('/account/email/verify-request'),
    sessions:      () => api.get('/account/sessions'),
    endSession:    (id) => api.delete(`/account/sessions/${id}`),
    prefs:         () => api.get('/account/notification-preferences'),
    savePrefs:     (data) => api.put('/account/notification-preferences', data),
    deactivate:    (password) => api.post('/account/deactivate', { password }),
};

export const invitationAPI = {
    list:   () => api.get('/admin/invitations'),
    create: (data) => api.post('/admin/invitations', data),
    revoke: (id) => api.delete(`/admin/invitations/${id}`),
};

export const draftAPI = {
    get:    () => api.get('/citizen/complaint-draft'),
    save:   (payload) => api.put('/citizen/complaint-draft', { payload }),
    remove: () => api.delete('/citizen/complaint-draft'),
};

export const serviceAreaAPI = {
    list:    (deptId) => api.get(`/admin/departments/${deptId}/service-areas`),
    create:  (deptId, data) => api.post(`/admin/departments/${deptId}/service-areas`, data),
    update:  (id, data) => api.put(`/admin/service-areas/${id}`, data),
    remove:  (id) => api.delete(`/admin/service-areas/${id}`),
    suggest: (lat, lng) => api.get('/admin/service-areas/suggest', { params: { lat, lng } }),
};

export const geoAPI = {
    reverse: (lat, lng, lang = 'en') => api.get('/geo/reverse', { params: { lat, lng, lang } }),
    search:  (q, lang = 'en') => api.get('/geo/search', { params: { q, lang } }),
    route:   (fromLat, fromLng, toLat, toLng, profile = 'driving') =>
        api.get('/geo/route', { params: { fromLat, fromLng, toLat, toLng, profile } }),
};

export const staffAPI = {
    workload: () => api.get('/admin/staff/workload'),
    activity: (id, page = 0) => api.get(`/admin/staff/${id}/activity`, { params: { page, size: 25 } }),
    mine:     (page = 0) => api.get('/subadmin/my-activity', { params: { page, size: 25 } }),
};

export const healthAPI = { get: () => api.get('/public/health') };
