export type AuthIdentity = {
  id: string;
  email_confirmed_at?: string | null;
} | null;
export type Membership = {
  user_id: string;
  role: string;
  status: string;
} | null;
export function hasStudioAccess(user: AuthIdentity, membership: Membership) {
  return Boolean(
    user?.email_confirmed_at &&
    membership?.user_id === user.id &&
    membership.status === 'active' &&
    (membership.role === 'owner' || membership.role === 'member'),
  );
}
export function canManageFriends(role: string) {
  return role === 'owner';
}
export function invitationIsUsable(
  invitation: { status: string; expires_at: string; email: string },
  email: string,
  now: Date,
) {
  return (
    invitation.status === 'pending' &&
    new Date(invitation.expires_at).getTime() > now.getTime() &&
    invitation.email === email.toLowerCase()
  );
}
