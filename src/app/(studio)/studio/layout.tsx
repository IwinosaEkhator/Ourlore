import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
import { StudioNav } from '@/components/studio-nav';
import { StudioCommandMenu } from '@/components/studio-command-menu';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
export const dynamic = 'force-dynamic';
export default async function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user,membership } = await requireStudioMembership();
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarding_complete,display_name')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!profile?.onboarding_complete || !profile.display_name)
    redirect('/onboarding');
  const {count:unread}=await supabase.from('studio_notifications').select('id',{count:'exact',head:true}).eq('group_id',membership.group_id).eq('user_id',user.id).is('read_at',null);
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="studio-header">
        <Link href="/studio" className="brand">ourlore<span>.</span><small className="block font-sans text-[.55rem] tracking-widest">STUDIO</small></Link>
        <StudioNav />
        <div className="flex items-center gap-2"><Link href="/studio/notifications" className="font-sans text-xs" aria-label={`${unread??0} unread notifications`}>Notes{unread?` (${unread})`:''}</Link><StudioCommandMenu /><Link href="/studio/publishing" className="studio-publish">Publish</Link><Link href="/studio/memories/new" className="studio-add">+ Add memory</Link></div>
      </header>
      <div className="studio-body">{children}</div>
    </div>
  );
}
