import test from 'node:test';
import assert from 'node:assert/strict';
import { canInviteRole, canManageOrganisation } from '../src/features/auth/access';
import {
  loginSchema,
  passwordSchema,
  safeAuthDestination,
  parseEmailSession,
  isAuthServiceUnavailable,
} from '../src/features/auth/validation';

test('authentication outages are distinguished from rejected credentials', () => {
  assert.equal(isAuthServiceUnavailable({ name: 'AuthRetryableFetchError', status: 0 }), true);
  assert.equal(isAuthServiceUnavailable({ name: 'AuthApiError', status: 503 }), true);
  assert.equal(isAuthServiceUnavailable({ name: 'AuthApiError', status: 400 }), false);
  assert.equal(isAuthServiceUnavailable({ name: 'AuthApiError', status: 429 }), false);
  assert.equal(isAuthServiceUnavailable(null), false);
});

test('default email links accept only complete invite/recovery sessions', () => {
  const tokens =
    '#access_token=long-enough-synthetic-access-token&refresh_token=synthetic-refresh-token';
  assert.equal(parseEmailSession(tokens), null);
  assert.equal(parseEmailSession(`${tokens}&type=signup`), null);
  assert.equal(parseEmailSession('#error=access_denied&type=invite'), null);
  assert.equal(parseEmailSession(`${tokens}&type=invite`)?.type, 'invite');
  assert.equal(parseEmailSession(`${tokens}&type=recovery`)?.type, 'recovery');
});

const owner = {
  isPlatformAdmin: false,
  memberships: [
    { organisation_id: 'org-a', user_id: 'owner', role: 'owner' as const, created_at: '' },
  ],
};
const sales = {
  isPlatformAdmin: false,
  memberships: [
    { organisation_id: 'org-a', user_id: 'sales', role: 'sales' as const, created_at: '' },
  ],
};

test('owners can invite only sales into their own organisation; sales cannot manage access', () => {
  assert.equal(canManageOrganisation(owner, 'org-a'), true);
  assert.equal(canManageOrganisation(owner, 'org-b'), false);
  assert.equal(canManageOrganisation(sales, 'org-a'), false);
  assert.equal(canInviteRole(owner, 'org-a', 'sales'), true);
  assert.equal(canInviteRole(owner, 'org-a', 'owner'), false);
  assert.equal(canInviteRole(owner, 'org-b', 'sales'), false);
  assert.equal(canInviteRole({ isPlatformAdmin: true, memberships: [] }, 'org-b', 'owner'), true);
});

test('authentication redirects reject external, encoded and protocol-relative destinations', () => {
  for (const destination of [
    'https://attacker.example',
    '//attacker.example',
    '/\\attacker.example',
    '%2f%2fattacker.example',
    '/dashboard/projects?next=https://attacker.example',
    null,
  ]) {
    assert.equal(safeAuthDestination(destination), '/dashboard/projects');
  }
  assert.equal(safeAuthDestination('/reset-password'), '/reset-password');
  assert.equal(safeAuthDestination('/dashboard/team'), '/dashboard/team');
});

test('password validation preserves spaces and validates confirmation', () => {
  const password = ' a sufficiently long passphrase ';
  assert.equal(loginSchema.parse({ email: ' owner@example.com ', password }).password, password);
  assert.equal(passwordSchema.parse({ password, confirmation: password }).password, password);
  assert.equal(
    passwordSchema.safeParse({ password, confirmation: password.trim() }).success,
    false,
  );
  assert.equal(
    passwordSchema.safeParse({ password: 'short', confirmation: 'short' }).success,
    false,
  );
});
