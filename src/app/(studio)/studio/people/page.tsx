import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
export default async function Page({searchParams}:{searchParams:Promise<{q?:string}>}) {
  const {membership}=await requireStudioMembership();
  const db=await createSupabaseServerClient();
  const {data:members}=await db.from('group_memberships').select('user_id,role').eq('group_id',membership.group_id).eq('status','active');
  const ids=(members??[]).map(m=>m.user_id);
  const {data:profiles}=ids.length?await db.from('studio_profiles').select('user_id,display_name,nickname,avatar_path,biography').in('user_id',ids):{data:[]};
  const q=(await searchParams).q?.trim().toLocaleLowerCase() ?? '';
  const visible=(profiles??[]).filter(p=>`${p.display_name??''} ${p.nickname??''}`.toLocaleLowerCase().includes(q));
  return <main className="max-w-5xl pb-20"><p className="eyebrow">THE PEOPLE WHO MADE IT</p><div className="mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-5"><h1 className="editorial-heading">Our people.</h1><Link href="/studio/settings/profile" className="button button-outline">Edit my profile</Link></div><form className="my-9 max-w-md"><label className="font-sans text-sm">Search friends<input name="q" className="field mt-2" defaultValue={q} placeholder="Name or nickname"/></label><button className="button mt-3">Search</button></form>
    {visible.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map(p=><Link href={`/studio/people/${p.user_id}`} className="paper-card p-6" key={p.user_id}>{p.avatar_path && <img className="mb-4 size-20 rounded-full object-cover" src={`/studio/media/profile/${p.user_id}/avatar`} alt=""/>}<h2 className="text-2xl">{p.display_name || 'Friend'}</h2><p className="font-sans text-sm">{p.nickname ? `“${p.nickname}” · ` : ''}{members?.find(m=>m.user_id===p.user_id)?.role}</p></Link>)}</div> : <p className="paper-card p-6">{q?'No friends match your search.':'No friend profiles yet.'}</p>}</main>;
}
