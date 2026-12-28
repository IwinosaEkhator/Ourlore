import { redirect } from 'next/navigation';
import { AuthPanel, FormMessage } from '@/components/auth-panel';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { saveProfile } from '@/features/profile/actions';
export const dynamic = 'force-dynamic';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { user } = await requireStudioMembership();
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name,nickname,onboarding_complete')
    .eq('user_id', user.id)
    .maybeSingle();
  if (profile?.onboarding_complete) redirect('/studio');
  const { error } = await searchParams;
  return (
    <AuthPanel
      kicker="YOUR FIRST PAGE"
      title="Make it yours."
      description="How should your friends know you here? You can change these details later."
    >
      <FormMessage error={error} />
      <form
        action={saveProfile}
        encType="multipart/form-data"
        className="space-y-5 font-sans text-sm"
      >
        <label className="block">
          Display name
          <input
            className="field mt-2"
            name="display_name"
            maxLength={80}
            defaultValue={profile?.display_name ?? ''}
            required
          />
        </label>
        <label className="block">
          Nickname <span className="text-[#625f57]">(optional)</span>
          <input
            className="field mt-2"
            name="nickname"
            maxLength={50}
            defaultValue={profile?.nickname ?? ''}
          />
        </label>
        <label className="block">
          Profile picture{' '}
          <span className="text-[#625f57]">(optional, up to 2 MB)</span>
          <input
            className="field mt-2"
            type="file"
            name="avatar"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        <button className="button w-full">Enter OurLore Studio ↗</button>
      </form>
    </AuthPanel>
  );
}
