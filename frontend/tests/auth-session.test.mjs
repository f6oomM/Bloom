import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getToken, getStoredUser, setAuthSession, restoreAuthSession, endAuthSession, accountRequest, getAccountData, saveAccountData } from '../src/services/api.js';

const account = { access_token: 'test-server-token', user_id: 42, email: 'qa@example.test', role: 'student' };
let storage, local;
function mockStorage(map) {
  return { get length() { return map.size; }, key: i => [...map.keys()][i] ?? null,
    getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) };
}
beforeEach(() => {
  storage = new Map();
  local = new Map();
  globalThis.localStorage = mockStorage(local);
  globalThis.sessionStorage = mockStorage(storage);
  globalThis.fetch = async () => { throw new Error('Unexpected network call'); };
});

for (const role of ['student', 'organization', 'admin']) {
  test(`restore ${role} using server identity, not cached role`, async () => {
    setAuthSession(account);
    globalThis.fetch = async (path, options) => {
      assert.ok(path.endsWith('/auth/me'));
      assert.equal(options.headers.Authorization, `Bearer ${account.access_token}`);
      return Response.json({ id: 42, email: account.email, role });
    };
    assert.equal((await restoreAuthSession()).role, role);
    assert.equal(getStoredUser().role, role);
  });
}

test('remove old local passwords and reject demo session', async () => {
  local.set('bloom_registered_students', '[{"password":"old-test-password"}]');
  local.set('bloom_token', 'demo-token');
  storage.set('bloom_token', 'demo-token');
  local.set('bloom_user', '{}');
  storage.set('bloom_user', '{}');
  assert.equal(await restoreAuthSession(), null);
  assert.equal(local.has('bloom_registered_students'), false);
  assert.equal(getToken(), null);
  assert.equal(getStoredUser(), null);
  assert.throws(() => setAuthSession({ ...account, access_token: 'demo-token' }));
});

test('expired or rejected token clears cached identity', async () => {
  setAuthSession(account);
  globalThis.fetch = async () => Response.json({ detail: 'Invalid token' }, { status: 401 });
  await assert.rejects(restoreAuthSession(), /Invalid token/);
  assert.equal(getToken(), null);
  assert.equal(getStoredUser(), null);
});

test('backend outage cannot restore cached identity', async () => {
  setAuthSession(account);
  await assert.rejects(restoreAuthSession(), /Cannot reach the server/);
  assert.equal(getToken(), null);
  assert.equal(getStoredUser(), null);
});

test('logout revokes server token and clears local session', async () => {
  setAuthSession(account);
  let called = false;
  globalThis.fetch = async (path, options) => {
    called = true;
    assert.ok(path.endsWith('/auth/logout'));
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, `Bearer ${account.access_token}`);
    return Response.json({ message: 'Logged out successfully.' });
  };
  await endAuthSession();
  assert.equal(called, true);
  assert.equal(getToken(), null);
  assert.equal(getStoredUser(), null);
});

test('logout also clears local session when offline', async () => {
  setAuthSession(account);
  await endAuthSession();
  assert.equal(getToken(), null);
  assert.equal(getStoredUser(), null);
});

test('auth page has no local account fallback or registration auto-login', async () => {
  const source = await readFile(new URL('../src/pages/student/AuthPage.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /registerLocalStudent|findLocalStudentLogin|demo-token|Demo student:|res\?\.access_token/);
  assert.match(source, /setPendingEmail\(regEmail\.trim\(\)\)/);
});

const other = { ...account, access_token: 'other-token', user_id: 17, email: 'other@example.test' };
test('two tabs keep separate tokens and identity even with shared localStorage', async () => {
  const tabA = globalThis.sessionStorage;
  setAuthSession(account);
  saveAccountData({profile: {full_name: 'A'}}, account);
  const tabB = mockStorage(new Map());
  globalThis.sessionStorage = tabB;
  setAuthSession(other);
  saveAccountData({profile: {full_name: 'B'}}, other);
  assert.equal(getToken(), other.access_token);
  assert.deepEqual(getAccountData(account), {});
  globalThis.sessionStorage = tabA;
  assert.equal(getToken(), account.access_token);
  assert.equal(getAccountData(account).profile.full_name, 'A');
  globalThis.fetch = async (_, options) => {
    assert.equal(options.headers.Authorization, `Bearer ${account.access_token}`);
    return Response.json({ok: true});
  };
  await accountRequest(account, '/students/me/profile', {method: 'PUT'});
  await endAuthSession();
  assert.deepEqual(getAccountData(account), {});
  globalThis.sessionStorage = tabB;
  assert.equal(getToken(), other.access_token);
  assert.equal(getAccountData(other).profile.full_name, 'B');
});
test('old shared session and cached profiles are discarded, never restored', async () => {
  local.set('bloom_token', account.access_token);
  local.set('bloom_user', JSON.stringify(account));
  local.set('bloom_account_data_old', '{"profile":{}}');
  local.set('unrelated', 'keep');
  assert.equal(await restoreAuthSession(), null);
  assert.equal(local.has('bloom_token'), false);
  assert.equal(local.has('bloom_account_data_old'), false);
  assert.equal(local.get('unrelated'), 'keep');
});
test('stale form cannot submit to a different signed-in account', async () => {
  setAuthSession(account);
  saveAccountData({profile: {full_name: 'A'}}, account);
  setAuthSession(other);
  let requests = 0;
  globalThis.fetch = async () => { requests++; return Response.json({}); };
  await assert.rejects(accountRequest(account, '/students/me/profile', {method: 'PUT'}), /session changed/);
  assert.equal(requests, 0);
  assert.deepEqual(getAccountData(account), {});
  assert.deepEqual(getAccountData(other), {});
});
test('a response from an old session cannot continue a multi-step write', async () => {
  setAuthSession(account);
  globalThis.fetch = async (_, options) => {
    assert.equal(options.headers.Authorization, `Bearer ${account.access_token}`);
    setAuthSession(other);
    return Response.json({});
  };
  await assert.rejects(accountRequest(account, '/students/me/profile', {method: 'PUT'}), /session changed/);
});
test('profile editor requires a successful server load and binds all writes to account', async () => {
  const source = await readFile(new URL('../src/pages/student/StudentProfile.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /saveLocally|getAccountData|saveAccountData|isDemoToken/);
  assert.match(source, /if \(!profileReady \|\| saving \|\| photoBusy\) return/);
  for (const path of ['profile', 'skills', 'interests']) assert.ok(source.includes(`accountRequest(activeUser, "/students/me/${path}"`));
});
