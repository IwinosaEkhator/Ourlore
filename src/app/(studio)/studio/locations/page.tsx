import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
export default async function Page() {
  const {membership}=await requireStudioMembership();
  const db=await createSupabaseServerClient();
  const {data:memories}=await db.from('memories').select('id,title,location_name,latitude,longitude').eq('group_id',membership.group_id).not('location_name','is',null).order('starts_at',{ascending:false}).limit(500);
  const places=new Map<string,typeof memories>();
  for(const memory of memories??[]) {const key=memory.location_name?.trim();if(!key)continue;places.set(key,[...(places.get(key)??[]),memory]);}
  return <main className="py-12 pb-24"><p className="eyebrow">PLACES WE REMEMBER</p><h1 className="editorial-heading my-5">Our places.</h1><p className="muted font-sans text-sm">Memories are grouped by their location name. Coordinates are saved for a future interactive map.</p>{places.size?<div className="mt-8 grid gap-5 sm:grid-cols-2">{[...places].map(([name,items])=><section className="paper-card p-6" key={name}><h2 className="text-3xl">{name}</h2><p className="muted mt-2 font-sans text-sm">{items?.length??0} memories{items?.[0]?.latitude!==null && items?.[0]?.longitude!==null?` · ${items?.[0]?.latitude}, ${items?.[0]?.longitude}`:''}</p><div className="mt-5 space-y-2 font-sans text-sm">{items?.slice(0,10).map(x=><p key={x.id}><Link className="underline" href={`/studio/memories/${x.id}`}>{x.title}</Link></p>)}</div></section>)}</div>:<div className="empty-frame mt-10">No places have been added yet.</div>}</main>;
}
