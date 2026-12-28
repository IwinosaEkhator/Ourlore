import { AuthPanel, AuthLinks, FormMessage } from '@/components/auth-panel';
import { signIn } from '@/features/auth/actions';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { error, notice } = await searchParams;
  return (
    <AuthPanel
      kicker="THE PRIVATE ARCHIVE"
      title="Welcome back."
      description="Your stories are waiting where you left them."
    >
      <FormMessage error={error} notice={notice} />
      <form action={signIn} className="space-y-5 font-sans text-sm">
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
        <label className="block">
          Password
          <input
            className="field mt-2"
            type="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </label>
        <button className="button w-full">Enter Studio ↗</button>
      </form>
      <AuthLinks />
      <p className="border-t border-[#d9cfc0] pt-5 font-sans text-xs text-[#625f57]">
        Only invited friends can join OurLore.
      </p>
    </AuthPanel>
  );
}
