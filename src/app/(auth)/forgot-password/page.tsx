import { AuthPanel, FormMessage } from '@/components/auth-panel';
import { requestPasswordReset } from '@/features/auth/actions';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { error, notice } = await searchParams;
  return (
    <AuthPanel
      kicker="ACCOUNT RECOVERY"
      title="Find your way back."
      description="We’ll send a password reset link if this email belongs to an account."
    >
      <FormMessage error={error} notice={notice} />
      <form
        action={requestPasswordReset}
        className="space-y-5 font-sans text-sm"
      >
        <label className="block">
          Email address
          <input
            className="field mt-2"
            type="email"
            name="email"
            autoComplete="email"
            required
          />
        </label>
        <button className="button w-full">Send reset link</button>
      </form>
    </AuthPanel>
  );
}
