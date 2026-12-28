import { requireOwner } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { InviteForm, ResendForm } from '@/components/invite-controls';
import { revokeInvitation, removeMember } from '@/features/invitations/actions';
import { FormMessage } from '@/components/auth-panel';
export const dynamic = 'force-dynamic';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const { user, membership } = await requireOwner();
  const admin = createAdminClient();
  const [{ data: invites }, { data: memberships }, { data: group }] =
    await Promise.all([
      admin
        .from('invitations')
        .select('id,email,status,expires_at,accepted_at,created_at')
        .eq('group_id', membership.group_id)
        .order('created_at', { ascending: false }),
      admin
        .from('group_memberships')
        .select('user_id,role')
        .eq('group_id', membership.group_id)
        .eq('status', 'active'),
      admin
        .from('groups')
        .select('name')
        .eq('id', membership.group_id)
        .single(),
    ]);
  const people = await Promise.all(
    (memberships ?? []).map(async (m) => {
      const [{ data: profile }, { data: account }] = await Promise.all([
        admin
          .from('profiles')
          .select('display_name,nickname')
          .eq('user_id', m.user_id)
          .maybeSingle(),
        admin.auth.admin.getUserById(m.user_id),
      ]);
      return { ...m, name: profile?.display_name, email: account.user?.email };
    }),
  );
  const { notice, error } = await searchParams;
  return (
    <main className="pb-20">
      <p className="eyebrow">THE GOOD COMPANY CLUB</p>
      <h1 className="my-6 text-6xl tracking-tight">Friends.</h1>
      <p className="muted mb-8 font-sans">
        Manage invitations and the people in {group?.name ?? 'your group'}.
      </p>
      <FormMessage notice={notice} error={error} />
      <InviteForm />
      <section className="mt-12">
        <h2 className="mb-5 text-4xl">
          Our people{' '}
          <span className="text-2xl text-[#a35d41]">({people.length})</span>
        </h2>
        <div className="space-y-3">
          {people.map((person) => (
            <div
              key={person.user_id}
              className="paper-card flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div>
                <p className="text-xl">
                  {person.name || person.email || 'Friend'}
                </p>
                <p className="muted font-sans text-sm">
                  {person.email} · {person.role}
                </p>
              </div>
              {person.role === 'member' && person.user_id !== user.id && (
                <form action={removeMember}>
                  <input type="hidden" name="user_id" value={person.user_id} />
                  <button className="font-sans text-sm underline underline-offset-4">
                    Remove member
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="mt-12">
        <h2 className="mb-5 text-4xl">Invitations</h2>
        <div className="space-y-3">
          {(invites ?? []).map((invite) => (
            <div
              key={invite.id}
              className="paper-card flex flex-wrap items-center justify-between gap-5 p-5"
            >
              <div>
                <p className="text-lg">{invite.email}</p>
                <p className="muted font-sans text-xs uppercase tracking-wider">
                  {invite.status === 'pending' &&
                  new Date(invite.expires_at) <= new Date()
                    ? 'Expired'
                    : invite.status}{' '}
                  ·{' '}
                  {invite.status === 'pending'
                    ? `Expires ${new Date(invite.expires_at).toLocaleDateString('en-GB')}`
                    : invite.accepted_at
                      ? `Accepted ${new Date(invite.accepted_at).toLocaleDateString('en-GB')}`
                      : ''}
                </p>
              </div>
              {invite.status === 'pending' && (
                <div className="flex flex-wrap gap-5 font-sans text-sm">
                  <ResendForm id={invite.id} />
                  <form action={revokeInvitation}>
                    <input type="hidden" name="id" value={invite.id} />
                    <button className="underline underline-offset-4">
                      Revoke
                    </button>
                  </form>
                </div>
              )}
            </div>
          ))}
          {!invites?.length && (
            <p className="muted font-sans text-sm">No invitations yet.</p>
          )}
        </div>
      </section>
    </main>
  );
}
