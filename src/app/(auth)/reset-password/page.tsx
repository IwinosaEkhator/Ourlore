import { AuthPanel, FormMessage } from '@/components/auth-panel';
import { updatePassword } from '@/features/auth/actions';
import { SubmitButton } from '@/components/submit-button';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
export const dynamic = 'force-dynamic';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect('/forgot-password');
  const { error } = await searchParams;
  return (
    <AuthPanel
      kicker="ACCOUNT RECOVERY"
      title="A fresh start."
      description="Choose a new password, then sign in again."
    >
      <FormMessage error={error} />
      <form action={updatePassword} className="space-y-5 font-sans text-sm">
        <label className="block">
          New password
          <input
            className="field mt-2"
            type="password"
            name="password"
            minLength={12}
            autoComplete="new-password"
            required
          />
        </label>
        <SubmitButton className="button w-full" pendingLabel="Saving…">
          Save password
        </SubmitButton>
      </form>
    </AuthPanel>
  );
}
