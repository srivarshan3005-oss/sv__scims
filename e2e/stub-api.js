// STAND-IN API for browser tests of the FRONTEND ONLY. It is NOT the Spring Boot backend and proves nothing about it.
// Serves frontend/build at /sv__scims/ and a small in-memory API at /api. Test accounts exist only in this process.
const http = require('http'); const fs = require('fs'); const path = require('path');
const BUILD = path.join(__dirname, '..', 'frontend', 'build'); const PORT = Number(process.env.PORT || 5055);
const ok = (data, message = 'OK') => ({ success: true, message, data });
const users = { 'admin@example.test': { id: 1, fullName: 'Test Admin', role: 'ROLE_ADMIN', password: 'Admin-Test-Pass-1' },
                'sub@example.test': { id: 2, fullName: 'Test Sub', role: 'ROLE_SUB_ADMIN', password: 'Sub-Test-Pass-12', departmentId: 1, departmentName: 'Roads Department' } };
let nextUser = 10, nextComplaint = 100; const complaints = {}; const log = []; let draft = '';
const tokens = {};
const page = (c) => ({ content: c, totalElements: c.length, totalPages: 1, last: true, pageNumber: 0, pageSize: 20 });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.map': 'application/json' };

function body(req) { return new Promise((res) => { const ch = []; req.on('data', (c) => ch.push(c)); req.on('end', () => res(Buffer.concat(ch))); }); }
function send(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); }
const jwt = (u, email) => { const t = 'tok-' + Math.random().toString(36).slice(2); tokens[t] = email; return { token: t, refreshToken: 'ref-' + t, id: u.id, email, fullName: u.fullName, role: u.role, departmentId: u.departmentId || null, departmentName: u.departmentName || null, preferredLanguage: 'en' }; };
const complaintView = (c) => ({ ...c, categoryName: 'Road Damage', departmentName: 'Roads Department', statusHistory: [{ id: 1, newStatus: 'PENDING', changedAt: c.createdAt, remarks: 'Complaint submitted' }], images: [] });

async function api(req, res, url) {
  const p = url.pathname.replace(/^\/api/, ''); const m = req.method;
  const raw = await body(req); const ct = req.headers['content-type'] || '';
  let json = {}; if (ct.includes('application/json') && raw.length) { try { json = JSON.parse(raw.toString()); } catch (e) { /* ignore */ } }
  log.push({ m, p, q: url.search });
  if (p === '/__log') return send(res, 200, log);
  if (p === '/__complaints') return send(res, 200, complaints);
  if (p === '/auth/register' && m === 'POST') {
    const email = (json.email || '').toLowerCase();
    if (users[email]) return send(res, 400, { success: false, message: 'Email is already registered.' });
    users[email] = { id: nextUser++, fullName: json.fullName, role: 'ROLE_CITIZEN', password: json.password };
    return send(res, 201, ok(null, 'Registration successful'));
  }
  if (p === '/auth/login' && m === 'POST') {
    const u = users[(json.email || '').toLowerCase()];
    if (!u || u.password !== json.password) return send(res, 401, { success: false, message: 'Invalid email or password' });
    const portalRole = { CITIZEN: 'ROLE_CITIZEN', ADMIN: 'ROLE_ADMIN', SUB_ADMIN: 'ROLE_SUB_ADMIN' }[json.portal];
    if (json.portal && portalRole !== u.role) return send(res, 400, { success: false, message: 'This account is not a ' + json.portal + ' account. Please use the correct sign-in page.' });
    return send(res, 200, ok(jwt(u, json.email.toLowerCase()), 'Login successful'));
  }
  if (p === '/auth/forgot-password') return send(res, 200, ok(null, 'If that address has an account, a reset link has been sent.'));
  if (p === '/auth/reset-password') return json.token === 'good-token' ? send(res, 200, ok(null, 'Password updated. Please sign in.')) : send(res, 400, { success: false, message: 'This link is invalid or has expired.' });
  if (p === '/auth/enroll/check') return url.searchParams.get('token') === 'inv-sub' ? send(res, 200, ok({ role: 'ROLE_SUB_ADMIN', departmentName: 'Roads Department', invitedEmail: null })) : send(res, 400, { success: false, message: 'This invitation is invalid, already used or has expired.' });
  if (p === '/auth/enroll') return json.token === 'inv-sub' ? send(res, 201, ok(null, 'Enrollment complete. You can sign in now.')) : send(res, 400, { success: false, message: 'This invitation is invalid, already used or has expired.' });
  if (p === '/auth/bootstrap-status') return send(res, 200, ok({ available: true }));
  if (p === '/auth/bootstrap-admin') return json.token === 'boot-token' ? send(res, 201, ok(null, 'First Admin created.')) : send(res, 400, { success: false, message: 'The setup token is invalid or first-Admin setup is no longer available.' });
  if (p === '/categories/active') return send(res, 200, ok([{ id: 1, name: 'Road Damage', departmentName: 'Roads Department' }, { id: 2, name: 'Garbage' }]));
  if (p === '/categories/subcategories') return send(res, 200, ok(url.searchParams.get('categoryId') === '1' ? [{ id: 11, categoryId: 1, name: 'Pothole', active: true }] : []));
  if (p === '/geo/reverse') return send(res, 200, ok({ available: true, places: [{ displayName: 'Test Road, Test Ward, Testville', latitude: +url.searchParams.get('lat'), longitude: +url.searchParams.get('lng'), road: 'Test Road', locality: 'Test Ward', postalCode: '600001', provider: 'nominatim' }] }));
  if (p === '/geo/search') return send(res, 200, ok({ available: true, places: [{ displayName: 'Searched Place, Testville', latitude: 11.05, longitude: 77.02, road: null, locality: 'Testville', postalCode: null, provider: 'nominatim' }] }));
  if (p === '/geo/route') {
    const a = [+url.searchParams.get('fromLat'), +url.searchParams.get('fromLng')], b = [+url.searchParams.get('toLat'), +url.searchParams.get('toLng')];
    return send(res, 200, ok({ available: true, reason: null, profile: url.searchParams.get('profile'), distanceM: 1234.5, durationS: 300, geometry: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b],
      steps: [{ type: 'depart', modifier: '', name: 'Start Road', distanceM: 600, durationS: 150 }, { type: 'turn', modifier: 'left', name: 'End Road', distanceM: 634.5, durationS: 150 }, { type: 'arrive', modifier: '', name: '', distanceM: 0, durationS: 0 }], provider: 'osrm' }));
  }
  if (p === '/citizen/complaint-draft') { if (m === 'PUT') { draft = json.payload || ''; return send(res, 200, ok(null)); } if (m === 'DELETE') { draft = ''; return send(res, 200, ok(null)); } return send(res, 200, ok({ payload: draft })); }
  if (p === '/citizen/complaints' && m === 'POST') {
    const text = raw.toString('latin1'); const mm = text.match(/name="complaint"[^]*?\r\n\r\n([^]*?)\r\n--/);
    let payload = {}; try { payload = JSON.parse(Buffer.from(mm[1], 'latin1').toString('utf8')); } catch (e) { return send(res, 400, { success: false, message: 'bad payload' }); }
    const id = nextComplaint++; complaints[id] = { id, referenceNumber: 'SCIMS-' + String(id).padStart(6, '0'), status: 'PENDING', createdAt: new Date().toISOString(), ...payload };
    return send(res, 201, ok(complaintView(complaints[id]), 'Complaint submitted'));
  }
  const cm = p.match(/^\/citizen\/complaints\/(\d+)$/);
  if (cm && m === 'GET') return complaints[cm[1]] ? send(res, 200, ok(complaintView(complaints[cm[1]]))) : send(res, 404, { success: false, message: 'Not found' });
  if (p === '/citizen/complaints' && m === 'GET') return send(res, 200, ok(page(Object.values(complaints).map(complaintView))));
  if (p.startsWith('/citizen/duplicates') || p.includes('similar')) return send(res, 200, ok([]));
  if (p === '/account/profile') return send(res, 200, ok({ id: 10, fullName: 'Test Citizen', email: 'c@example.test', emailVerified: false, phone: '', address: '', preferredLanguage: 'en', role: 'ROLE_CITIZEN' }));
  if (p === '/account/sessions') return send(res, 200, ok([]));
  if (p === '/account/notification-preferences') return send(res, 200, ok({ inApp: true, email: false, status: true, assignment: true, escalation: true }));
  if (p.startsWith('/notifications') && p.includes('unread')) return send(res, 200, ok(0));
  if (p.startsWith('/notifications')) return send(res, 200, ok(page([])));
  // anything else: an empty-but-valid answer so pages render their empty states
  return send(res, 200, ok(m === 'GET' ? (/(s|ies)$/.test(p) ? [] : {}) : null));
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  let rel = url.pathname.replace(/^\/sv__scims\/?/, '/'); if (rel === '/') rel = '/index.html';
  let file = path.join(BUILD, rel);
  if (!file.startsWith(BUILD) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(BUILD, 'index.html');   // SPA fallback
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('stub on', PORT));
