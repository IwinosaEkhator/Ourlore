import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { updateGroup } from '@/features/invitations/actions';
import { signOut } from '@/features/auth/actions';
import { FormMessage } from '@/components/auth-panel';
import { saveProfile } from '@/features/profile/actions';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const { user, membership } = await requireStudioMembership();
  const supabase = await createSupabaseServerClient();
  const [{ data: group }, { data: profile }] = await Promise.all([
    supabase
      .from('groups')
      .select('name')
      .eq('id', membership.group_id)
      .single(),
    supabase
      .from('profiles')
      .select('display_name,nickname')
      .eq('user_id', user.id)
      .single(),
  ]);
  const { notice, error } = await searchParams;
  return (
    <main className="max-w-2xl pb-20">
      <p className="eyebrow">STUDIO</p>
      <h1 className="my-6 text-6xl">Settings.</h1>
      <FormMessage notice={notice} error={error} />
      <div className="paper-card mt-6 space-y-5 p-8">
        <h2 className="text-3xl">Your profile</h2>
        <p className="muted font-sans text-sm">
          Signed in as {user.email} · {membership.role}
        </p>
        <form action={saveProfile} className="space-y-4 font-sans text-sm">
          <input type="hidden" name="source" value="settings" />
          <label className="block">
            Display name
            <input
              className="field mt-2"
              name="display_name"
              defaultValue={profile?.display_name ?? ''}
              maxLength={80}
              required
            />
          </label>
          <label className="block">
            Nickname
            <input
              className="field mt-2"
              name="nickname"
              defaultValue={profile?.nickname ?? ''}
              maxLength={50}
            />
          </label>
          <label className="block">
            New picture (optional)
            <input
              className="field mt-2"
              type="file"
              name="avatar"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
          <button className="button">Save profile</button>
        </form>
      </div>
      <div className="paper-card mt-8 space-y-5 p-8">
        <h2 className="text-3xl">Your group</h2>
        <p className="font-sans text-sm">{group?.name}</p>
        {membership.role === 'owner' && (
          <form action={updateGroup} className="space-y-4 font-sans text-sm">
            <label className="block">
              Group name
              <input
                className="field mt-2"
                name="name"
                defaultValue={group?.name}
                maxLength={120}
                required
              />
            </label>
            <button className="button">Save group name</button>
          </form>
        )}
      </div>
      <form action={signOut} className="mt-8">
        <button className="button button-outline">Sign out</button>
      </form>
    </main>
  );
}
