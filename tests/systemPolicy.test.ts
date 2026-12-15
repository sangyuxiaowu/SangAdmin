import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { clearClientPolicy, isClientPolicy, readClientPolicy, readSystemMode, saveClientPolicy } from '../src/api/sessionPolicy.ts';
import { isModulePathAvailable } from '../src/data/navigation.ts';
import { organizationDescendantIds, transferDestinations } from '../src/utils/organizations.ts';

const noOrganization = { organizationEnabled: false, rootOrganizationId: null };

const values = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  },
});
beforeEach(() => values.clear());

test('client policy accepts only supported integer ranges', () => {
  assert.equal(isClientPolicy({ idleSessionTimeoutMinutes: 1, minimumPasswordLength: 8 }), true);
  assert.equal(isClientPolicy({ idleSessionTimeoutMinutes: 1440, minimumPasswordLength: 128 }), true);
  for (const invalid of [null, {}, { idleSessionTimeoutMinutes: 0, minimumPasswordLength: 12 },
    { idleSessionTimeoutMinutes: 1441, minimumPasswordLength: 12 },
    { idleSessionTimeoutMinutes: 1.5, minimumPasswordLength: 12 },
    { idleSessionTimeoutMinutes: 15, minimumPasswordLength: 7 },
    { idleSessionTimeoutMinutes: 15, minimumPasswordLength: 129 },
    { idleSessionTimeoutMinutes: '15', minimumPasswordLength: 12 }]) {
    assert.equal(isClientPolicy(invalid), false);
  }
});

test('cache stores only the two client fields and preserves a snapshot', () => {
  const policy = { idleSessionTimeoutMinutes: 30, minimumPasswordLength: 20, auditLogRetentionDays: 90 };
  saveClientPolicy('user-one', policy, noOrganization);
  policy.minimumPasswordLength = 24;
  assert.deepEqual(readClientPolicy('user-one'), { idleSessionTimeoutMinutes: 30, minimumPasswordLength: 20 });
});

test('another user cannot restore a previous user policy', () => {
  saveClientPolicy('user-one', { idleSessionTimeoutMinutes: 30, minimumPasswordLength: 20 }, noOrganization);
  assert.equal(readClientPolicy('user-two'), null);
});

test('invalid or malformed cached policies require a new login', () => {
  values.set('sang_client_policy', '{invalid json');
  assert.equal(readClientPolicy('user-one'), null);
  values.set('sang_client_policy', JSON.stringify({ userId: 'user-one', policy: { idleSessionTimeoutMinutes: 0, minimumPasswordLength: 20 } }));
  assert.equal(readClientPolicy('user-one'), null);
});

test('session cleanup removes the cached policy', () => {
  saveClientPolicy('user-one', { idleSessionTimeoutMinutes: 30, minimumPasswordLength: 20 }, noOrganization);
  clearClientPolicy();
  assert.equal(readClientPolicy('user-one'), null);
  assert.equal(readSystemMode('user-one'), null);
});

test('system mode snapshot is restored only for the logged-in user', () => {
  const mode = { organizationEnabled: true, rootOrganizationId: 'root-organization' };
  saveClientPolicy('user-one', { idleSessionTimeoutMinutes: 30, minimumPasswordLength: 20 }, mode);
  mode.rootOrganizationId = 'changed-after-login';
  assert.deepEqual(readSystemMode('user-one'), { organizationEnabled: true, rootOrganizationId: 'root-organization' });
  assert.equal(readSystemMode('user-two'), null);
});

test('missing or inconsistent system modes require a new login', () => {
  for (const systemMode of [undefined, null, {}, { organizationEnabled: true, rootOrganizationId: null },
    { organizationEnabled: false, rootOrganizationId: 'unexpected-root' },
    { organizationEnabled: 'false', rootOrganizationId: null }]) {
    values.set('sang_client_policy', JSON.stringify({ userId: 'user-one', systemMode }));
    assert.equal(readSystemMode('user-one'), null);
  }
  values.set('sang_client_policy', '{invalid json');
  assert.equal(readSystemMode('user-one'), null);
  saveClientPolicy('user-one', { idleSessionTimeoutMinutes: 30, minimumPasswordLength: 20 }, noOrganization);
  assert.deepEqual(readSystemMode('user-one'), noOrganization);
});

test('organization paths stay unavailable without the persisted organization mode', () => {
  assert.equal(isModulePathAvailable('/org', noOrganization, true), false);
  assert.equal(isModulePathAvailable('/org', null, true), false);
  assert.equal(isModulePathAvailable('/org', { organizationEnabled: true, rootOrganizationId: 'root' }, true), true);
  assert.equal(isModulePathAvailable('/users', noOrganization, true), true);
  assert.equal(isModulePathAvailable('/profile', noOrganization, true), true);
  assert.equal(isModulePathAvailable('/security-2fa', noOrganization, false), false);
  assert.equal(isModulePathAvailable('/security-2fa', noOrganization, true), true);
});

test('transfer choices require active destination scope and keep administrators at root', () => {
  const options = [
    { id: 'root', code: 'ROOT', name: 'Root', isRoot: true, isEffectivelyEnabled: true },
    { id: 'own', code: 'OWN', name: 'Own', isRoot: false, isEffectivelyEnabled: true },
    { id: 'disabled', code: 'OFF', name: 'Disabled', isRoot: false, isEffectivelyEnabled: false },
    { id: 'other', code: 'OTHER', name: 'Other', isRoot: false, isEffectivelyEnabled: true },
  ];
  assert.deepEqual(transferDestinations(options, ['root', 'own', 'disabled'], 'own', false).map(option => option.id), ['root']);
  assert.deepEqual(transferDestinations(options, ['root', 'own'], 'root', true), []);
  assert.deepEqual(transferDestinations(options, ['own'], 'other', false).map(option => option.id), ['own']);
});