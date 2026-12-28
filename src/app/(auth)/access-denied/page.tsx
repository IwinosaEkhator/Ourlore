import Link from 'next/link';
import { AuthPanel, FormMessage } from '@/components/auth-panel';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <AuthPanel
      kicker="PRIVATE SPACE"
      title="Not this chapter."
      description="You need an active invitation and membership to enter the Studio."
    >
      <FormMessage error={error} />
      <Link className="button" href="/login">
        Sign in with an invited account
      </Link>
      <p className="font-sans text-sm text-[#625f57]">
        If you were removed or your link expired, ask the group owner for a new
        invitation.
      </p>
    </AuthPanel>
  );
}
