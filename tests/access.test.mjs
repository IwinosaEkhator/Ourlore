import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasStudioAccess,
  canManageFriends,
  invitationIsUsable,
} from '../src/lib/access.ts';

const user = { id: 'u1', email_confirmed_at: '2026-12-28T00:00:00Z' };
const owner = { user_id: 'u1', role: 'owner', status: 'active' };
const member = { ...owner, role: 'member' };

test('only confirmed active owner and member enter Studio', () => {
  assert.equal(hasStudioAccess(user, owner), true);
  assert.equal(hasStudioAccess(user, member), true);
  assert.equal(hasStudioAccess(null, owner), false);
  assert.equal(
    hasStudioAccess({ ...user, email_confirmed_at: null }, owner),
    false,
  );
  assert.equal(hasStudioAccess(user, { ...member, status: 'revoked' }), false);
  assert.equal(hasStudioAccess(user, { ...member, user_id: 'u2' }), false);
  assert.equal(hasStudioAccess(user, { ...member, role: 'visitor' }), false);
  assert.equal(canManageFriends('owner'), true);
  assert.equal(canManageFriends('member'), false);
  assert.equal(canManageFriends('visitor'), false);
});

test('invitation is limited to recipient, pending status and future expiry', () => {
  const now = new Date('2026-12-28T12:00:00Z');
  const invitation = {
    email: 'friend@example.com',
    status: 'pending',
    expires_at: '2027-01-04T12:00:00Z',
  };
  assert.equal(invitationIsUsable(invitation, 'FRIEND@example.com', now), true);
  assert.equal(invitationIsUsable(invitation, 'other@example.com', now), false);
  assert.equal(
    invitationIsUsable(
      { ...invitation, status: 'accepted' },
      invitation.email,
      now,
    ),
    false,
  );
  assert.equal(
    invitationIsUsable(
      { ...invitation, status: 'revoked' },
      invitation.email,
      now,
    ),
    false,
  );
  assert.equal(
    invitationIsUsable(
      { ...invitation, expires_at: now.toISOString() },
      invitation.email,
      now,
    ),
    false,
  );
});
