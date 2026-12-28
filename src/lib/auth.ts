import 'server-only';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from './supabase/server';
import { hasStudioAccess, canManageFriends } from './access';

export type Role = 'owner' | 'member' | 'visitor';
export async function getStudioMembership() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
    return null;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user || !user.email_confirmed_at) return null;
  const { data: membership, error: membershipError } = await supabase
    .from('group_memberships')
    .select('group_id, user_id, role, status')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .order('created_at')
    .limit(1)
    .maybeSingle();
  if (membershipError || !hasStudioAccess(user, membership)) return null;
  return {
    user,
    membership: membership as { group_id: string; role: 'owner' | 'member' },
  };
}
export async function requireStudioMembership() {
  const session = await getStudioMembership();
  if (session) return session;
  const supabase =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      ? await createSupabaseServerClient()
      : null;
  const { data } = supabase
    ? await supabase.auth.getUser()
    : { data: { user: null } };
  if (data.user)
    redirect(data.user.email_confirmed_at ? '/access-denied' : '/verify-email');
  redirect('/login?next=/studio');
}
export async function requireOwner() {
  const session = await requireStudioMembership();
  if (!canManageFriends(session.membership.role)) redirect('/access-denied');
  return session;
}
