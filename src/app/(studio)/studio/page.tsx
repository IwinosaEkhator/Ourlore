import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
export default async function Page() {
  const {membership}=await requireStudioMembership();
  const db=await createSupabaseServerClient();
  const [{data:g},{count:peopleCount},{count:albumCount},{count:photoCount},{count:videoCount}]=await Promise.all([
    db.from('groups').select('name,welcome_message,motto,portrait_path,portrait_position').eq('id',membership.group_id).single(),
    db.from('group_memberships').select('user_id',{count:'exact',head:true}).eq('group_id',membership.group_id).eq('status','active'),
    db.from('memories').select('id',{count:'exact',head:true}).eq('group_id',membership.group_id),
    db.from('media_items').select('id',{count:'exact',head:true}).eq('group_id',membership.group_id).eq('kind','photo'),
    db.from('media_items').select('id',{count:'exact',head:true}).eq('group_id',membership.group_id).eq('kind','video'),
  ]);
  return <main className="studio-content pb-20"><section className="studio-hero" style={g?.portrait_path?{backgroundImage:'linear-gradient(90deg,rgba(12,33,27,.85),rgba(12,33,27,.25)),url(/studio/media/group/portrait)',backgroundPosition:`center ${g.portrait_position??50}%`}:{}}><div className="relative z-10"><p className="eyebrow text-[#ecd5bd]">{g?.name??'OurLore'} · Private Studio</p><h1 className="hero-title mt-6">These were<br/><em>the good days.</em></h1><p className="mt-7 max-w-lg font-sans text-base text-[#f8eee1]">{g?.welcome_message || 'A private home for the moments and people we want to remember.'}</p><div className="mt-6 flex flex-wrap gap-3"><Link className="button bg-[#eed8b9] text-[#203629]" href="/studio/memories/new">+ Create hangout</Link><Link className="button border-white bg-transparent" href="/studio/memories">Browse memories</Link></div></div></section>
    <section className="py-16"><p className="eyebrow">Your group, in numbers</p><h2 className="editorial-heading mt-4">Little moments.<br/>Big memories.</h2><p className="mt-7 font-sans text-sm">{peopleCount??0} friends · {albumCount??0} hangouts · {photoCount??0} photos · {videoCount??0} videos</p></section>
    <section className="pb-20"><div className="flex items-end justify-between gap-4"><h2 className="editorial-heading">Our memories.</h2><Link href="/studio/memories" className="font-sans text-sm underline">View archive ↗</Link></div><div className="mt-7 grid gap-4 md:grid-cols-3">{[['Hangouts','/studio/memories',`${albumCount??0} albums`],['Photos','/studio/photos',`${photoCount??0} shared photos`],['Videos','/studio/videos',`${videoCount??0} shared videos`]].map(([title,href,caption])=><Link href={href} key={title} className="studio-deck-card"><span className="text-3xl">{title}</span><span className="font-sans text-sm">{caption}</span></Link>)}</div></section>{g?.motto && <p className="border-t border-[#d9cfc0] py-10 italic">{g.motto}</p>}</main>;
}
