'use server';
import { randomBytes, createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireOwner } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendInvitationEmail } from '@/services/invitation-email';
import { consumeRateLimit } from '@/lib/rate-limit';

export type InviteResult = {
  message: string;
  link?: string;
  tone?: 'success' | 'error';
};
const emailSchema = z.string().trim().toLowerCase().email().max(254);
const idSchema = z.string().uuid();
async function issue(
  groupId: string,
  ownerId: string,
  address: string,
  id?: string,
): Promise<InviteResult> {
  const admin = createAdminClient();
  const host = (await headers()).get('host');
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (!configured)
    return {
      message: 'Configure NEXT_PUBLIC_SITE_URL before creating invitations.',
    };
  const base = new URL(configured);
  if (base.protocol !== 'https:' && base.hostname !== 'localhost')
    return {
      message: 'Configure a secure site URL before sharing invitations.',
    };
  if (host && base.host !== host && process.env.NODE_ENV !== 'development')
    return { message: 'Configured site URL does not match this deployment.' };
  if (!await consumeRateLimit('invitation',ownerId,20,3600))
    return { message: 'Invitation limit reached. Try again later.', tone:'error' };
  const token = randomBytes(32).toString('hex');
  const token_hash = createHash('sha256').update(token).digest('hex');
  const expires_at = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
  const result = id
    ? await admin
        .from('invitations')
        .update({
          token_hash,
          expires_at,
          created_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('group_id', groupId)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle()
    : await admin
        .from('invitations')
        .insert({
          group_id: groupId,
          email: address,
          token_hash,
          expires_at,
          invited_by: ownerId,
        })
        .select('id')
        .maybeSingle();
  if (result.error || !result.data)
    return {
      message:
        'Unable to issue this invitation. An invitation for this email may already be pending.',
    };
  revalidatePath('/studio/friends');
  const link = new URL(`/invite/${token}`, base).toString();
  const delivery = await sendInvitationEmail(address, link);
  return {
    tone: delivery === 'failed' ? 'error' : 'success',
    message:
      delivery === 'sent'
        ? `Invitation email accepted for ${address}. You can also copy the link below.`
        : delivery === 'unconfigured'
          ? `Invitation ready for ${address}. Email delivery is not configured; copy and share this link.`
          : `Invitation ready, but email delivery failed. Copy and share this link, or try a new link later.`,
    link,
  };
}

export async function inviteFriend(
  _previous: InviteResult,
  form: FormData,
): Promise<InviteResult> {
  const { user, membership } = await requireOwner();
  const address = emailSchema.safeParse(form.get('email'));
  if (!address.success || address.data === user.email?.toLowerCase())
    return { message: 'Enter a different valid email address.' };
  const admin = createAdminClient();
  const { count } = await admin
    .from('invitations')
    .select('id', { count: 'exact', head: true })
    .eq('group_id', membership.group_id)
    .eq('status', 'pending');
  if ((count ?? 0) >= 100)
    return {
      message: 'Too many pending invitations. Revoke old invitations first.',
    };
  const { data: existing } = await admin
    .from('group_memberships')
    .select('user_id')
    .eq('group_id', membership.group_id)
    .eq('status', 'active');
  for (const member of existing ?? []) {
    const { data } = await admin.auth.admin.getUserById(member.user_id);
    if (data.user?.email?.toLowerCase() === address.data)
      return { message: 'This friend is already a member.' };
  }
  return issue(membership.group_id, user.id, address.data);
}

export async function resendInvitation(
  _previous: InviteResult,
  form: FormData,
): Promise<InviteResult> {
  const { user, membership } = await requireOwner();
  const id = idSchema.safeParse(form.get('id'));
  if (!id.success) return { message: 'Invitation unavailable.' };
  const admin = createAdminClient();
  const { data } = await admin
    .from('invitations')
    .select('email')
    .eq('id', id.data)
    .eq('group_id', membership.group_id)
    .eq('status', 'pending')
    .maybeSingle();
  if (!data) return { message: 'Invitation unavailable.' };
  return issue(membership.group_id, user.id, data.email, id.data);
}

export async function revokeInvitation(form: FormData) {
  const { membership } = await requireOwner();
  const id = idSchema.safeParse(form.get('id'));
  if (!id.success) redirect('/studio/friends?error=Invitation%20unavailable');
  const { data, error } = await createAdminClient()
    .from('invitations')
    .update({ status: 'revoked' })
    .eq('id', id.data)
    .eq('group_id', membership.group_id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();
  if (error || !data)
    redirect('/studio/friends?error=Invitation%20unavailable');
  revalidatePath('/studio/friends');
  redirect('/studio/friends?notice=Invitation%20revoked');
}

export async function removeMember(form: FormData) {
  const { user, membership } = await requireOwner();
  const id = idSchema.safeParse(form.get('user_id'));
  if (!id.success || id.data === user.id)
    redirect('/studio/friends?error=Cannot%20remove%20this%20member');
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('group_memberships')
    .update({ status: 'revoked' })
    .eq('group_id', membership.group_id)
    .eq('user_id', id.data)
    .eq('role', 'member')
    .eq('status', 'active')
    .select('user_id')
    .maybeSingle();
  if (error || !data) redirect('/studio/friends?error=Member%20unavailable');
  revalidatePath('/studio/friends');
  redirect('/studio/friends?notice=Member%20removed');
}

export async function updateGroup(form: FormData) {
  const { membership } = await requireOwner();
  const name = z.string().trim().min(1).max(120).safeParse(form.get('name'));
  if (!name.success)
    redirect('/studio/settings?error=Enter%20a%20group%20name');
  const { error } = await createAdminClient()
    .from('groups')
    .update({ name: name.data })
    .eq('id', membership.group_id);
  if (error) redirect('/studio/settings?error=Unable%20to%20save%20group');
  revalidatePath('/studio/settings');
  redirect('/studio/settings?notice=Group%20updated');
}
