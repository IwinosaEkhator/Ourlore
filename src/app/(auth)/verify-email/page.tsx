import { AuthPanel, FormMessage } from '@/components/auth-panel';
import { resendVerification } from '@/features/auth/actions';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; error?: string; notice?: string }>;
}) {
  const { email, error, notice } = await searchParams;
  return (
    <AuthPanel
      kicker="ONE MORE STEP"
      title="Check your inbox."
      description="Open the verification link we sent to your email. Then finish your profile and enter Studio."
    >
      <FormMessage error={error} notice={notice} />
      <form action={resendVerification} className="space-y-4 font-sans text-sm">
        <label className="block">
          Email address
          <input
            className="field mt-2"
            type="email"
            name="email"
            defaultValue={email ?? ''}
            required
          />
        </label>
        <button className="button button-outline w-full">
          Resend verification link
        </button>
      </form>
    </AuthPanel>
  );
}
