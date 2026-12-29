// Exercises the real interceptor with a fake transport (no backend involved).
jest.mock('axios', () => {
  const real = jest.requireActual('axios/dist/node/axios.cjs');
  return real;
});
const axios = require('axios');

let refreshCalls; let refreshResult;
const reply = (config, status, data) => {
  const response = { status, data, config, headers: {} };
  if (status < 300) return Promise.resolve(response);
  const err = new Error(String(status)); err.config = config; err.response = response;
  return Promise.reject(err);
};
axios.defaults.adapter = (config) => {
  if (config.url.endsWith('/auth/refresh')) { refreshCalls += 1; return refreshResult(config); }
  const auth = String(config.headers.Authorization || '');
  return auth === 'Bearer new' ? reply(config, 200, { ok: true }) : reply(config, 401, {});
};
const api = require('./index').default;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('token', 'old');
  localStorage.setItem('refreshToken', 'r1');
  window.history.pushState({}, '', '/login');
  refreshCalls = 0;
  refreshResult = (c) => reply(c, 200, { data: { token: 'new', refreshToken: 'r2' } });
});

test('parallel 401s share one refresh and all retry', async () => {
  const res = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
  expect(res.map((r) => r.status)).toEqual([200, 200, 200]);
  expect(refreshCalls).toBe(1);
  expect(localStorage.getItem('refreshToken')).toBe('r2');
});

test('logout-all with an expired access token refreshes and retries', async () => {
  await expect(api.post('/auth/logout-all')).resolves.toMatchObject({ status: 200 });
  expect(refreshCalls).toBe(1);
});

test('a rejected refresh signs out without looping', async () => {
  refreshResult = (c) => reply(c, 401, {});
  await expect(api.get('/a')).rejects.toBeTruthy();
  expect(refreshCalls).toBe(1);
  expect(localStorage.getItem('token')).toBeNull();
  expect(localStorage.getItem('refreshToken')).toBeNull();
});

test('a server fault during refresh keeps the session', async () => {
  refreshResult = (c) => reply(c, 503, {});
  await expect(api.get('/a')).rejects.toBeTruthy();
  expect(localStorage.getItem('refreshToken')).toBe('r1');
});

test('signing out while a refresh is in flight does not restore tokens', async () => {
  refreshResult = (c) => { localStorage.clear(); return reply(c, 200, { data: { token: 'new', refreshToken: 'r2' } }); };
  await expect(api.get('/a')).rejects.toBeTruthy();
  expect(localStorage.getItem('token')).toBeNull();
});

test('login failure never triggers a refresh', async () => {
  await expect(api.post('/auth/login', {})).rejects.toBeTruthy();
  expect(refreshCalls).toBe(0);
});
