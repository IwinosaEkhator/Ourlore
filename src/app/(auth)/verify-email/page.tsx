import { AuthPanel, FormMessage } from '@/components/auth-panel';
import { resendVerification } from '@/features/auth/actions';
import { SubmitButton } from '@/components/submit-button';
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
        <SubmitButton
          className="button button-outline w-full"
          pendingLabel="Sending."
        >
          Resend verification link
        </SubmitButton>
      </form>
    </AuthPanel>
  );
}
