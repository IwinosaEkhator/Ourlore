import Link from 'next/link';
import { getPublishedGroup,sectionVisible } from '@/services/public-yearbook';
import { createAdminClient } from '@/lib/supabase/admin';
export const dynamic='force-dynamic';
export default async function Page() {
  const group=await getPublishedGroup();
  const {data}=group&&sectionVisible(group,'places')?await createAdminClient().from('memories').select('id,title,location_name').eq('group_id',group.id).eq('visibility','public').eq('public_location_name_consent',true).not('published_at','is',null).not('location_name','is',null).order('starts_at',{ascending:false}).limit(500):{data:[]};
  const result={items:data??[]};
  const places=new Map<string,typeof result.items>();
  for(const memory of result.items){if(memory.location_name){const key=memory.location_name.trim();places.set(key,[...(places.get(key)??[]),memory]);}}
  return <main className="yearbook-content min-h-[65vh] py-16"><p className="eyebrow">Places we remember</p><h1 className="editorial-heading my-6">We were here.</h1>{places.size?<div className="mt-12 grid gap-6 sm:grid-cols-2">{[...places].map(([name,items])=><section className="paper-card p-8" key={name}><h2 className="text-4xl">{name}</h2><div className="mt-5 space-y-3 font-sans text-sm">{items.map(x=><p key={x.id}><Link href={`/memories/${x.id}`} className="underline">{x.title}</Link></p>)}</div></section>)}</div>:<div className="empty-frame mt-10">No places have been shared yet.</div>}</main>;
}
