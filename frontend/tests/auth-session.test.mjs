import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getToken, getStoredUser, setAuthSession, restoreAuthSession, endAuthSession } from '../src/services/api.js';

const account = { access_token: 'test-server-token', user_id: 42, email: 'qa@example.test', role: 'student' };
let storage;
beforeEach(() => {
  storage = new Map();
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) };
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
  storage.set('bloom_registered_students', '[{"password":"old-test-password"}]');
  storage.set('bloom_token', 'demo-token');
  storage.set('bloom_user', '{}');
  assert.equal(await restoreAuthSession(), null);
  assert.equal(storage.has('bloom_registered_students'), false);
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
