import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
import { StudioNav } from '@/components/studio-nav';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
export const dynamic = 'force-dynamic';
export default async function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = await requireStudioMembership();
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarding_complete,display_name')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!profile?.onboarding_complete || !profile.display_name)
    redirect('/onboarding');
  return (
    <div className="shell min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-6 border-b border-[#d9cfc0] py-6">
        <Link href="/" className="text-3xl tracking-[-.08em]">
          ourlore.
          <small className="block font-sans text-[.55rem] tracking-widest">
            STUDIO
          </small>
        </Link>
        <span className="eyebrow">Private Studio</span>
      </header>
      <div className="py-8">
        <StudioNav />
      </div>
      {children}
    </div>
  );
}
