import Link from 'next/link';
import { createHash } from 'node:crypto';
import { AuthPanel } from '@/components/auth-panel';
import { SubmitButton } from '@/components/submit-button';
import { createAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  createInvitedAccount,
  acceptExistingAccount,
} from '@/features/auth/actions';

export const dynamic = 'force-dynamic';
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token) || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    return <Unavailable />;
  const admin = createAdminClient();
  const { data: invite } = await admin
    .from('invitations')
    .select('email,group_id')
    .eq('token_hash', createHash('sha256').update(token).digest('hex'))
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (!invite) return <Unavailable />;
  const { data: group } = await admin
    .from('groups')
    .select('name')
    .eq('id', invite.group_id)
    .single();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return (
    <AuthPanel
      kicker="A FRIEND SENT YOU A PLACE"
      title="Come on in."
      description={`You’ve been invited to ${group?.name ?? 'OurLore'}. Your link expires in seven days and works only for ${invite.email}.`}
    >
      {user?.email_confirmed_at ? (
        <>
          <p className="font-sans text-sm">
            Signed in as {user.email}.{' '}
            {user.email?.toLowerCase() !== invite.email
              ? 'Sign in with the invited email address to accept.'
              : ''}
          </p>
          {user.email?.toLowerCase() === invite.email && (
            <form action={acceptExistingAccount}>
              <input type="hidden" name="token" value={token} />
              <SubmitButton
                className="button w-full"
                pendingLabel="Accepting invitation."
              >
                Accept invitation
              </SubmitButton>
            </form>
          )}
        </>
      ) : (
        <form
          action={createInvitedAccount}
          className="space-y-5 font-sans text-sm"
        >
          <input type="hidden" name="token" value={token} />
          <label className="block">
            Invited email
            <input
              className="field mt-2"
              type="email"
              name="email"
              value={invite.email}
              readOnly
            />
          </label>
          <label className="block">
            Create a password
            <input
              className="field mt-2"
              type="password"
              name="password"
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              required
            />
            <span className="mt-1 block text-xs text-[#625f57]">
              At least 12 characters.
            </span>
          </label>
          <SubmitButton
            className="button w-full"
            pendingLabel="Creating your account."
          >
            Create my account ↗
          </SubmitButton>
        </form>
      )}
      <p className="font-sans text-sm">
        Already have an account?{' '}
        <Link className="underline" href="/login">
          Sign in
        </Link>
        , then open this invitation again.
      </p>
    </AuthPanel>
  );
}
function Unavailable() {
  return (
    <AuthPanel
      kicker="INVITATION"
      title="This link has faded."
      description="It may have expired, been used or been revoked."
    >
      <Link className="button" href="/">
        Back to the yearbook
      </Link>
    </AuthPanel>
  );
}
