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
  return <main className="yearbook-content public-places min-h-[65vh] py-16 md:py-24"><p className="eyebrow">Places we remember</p><h1 className="editorial-heading my-6">We were here.</h1>{places.size?<div className="mt-14 grid gap-0 sm:grid-cols-2">{[...places].map(([name,items])=><section className="place-entry py-8 pr-8" key={name}><h2 className="text-4xl">{name}</h2><div className="mt-5 space-y-3 font-sans text-sm">{items.map(x=><p key={x.id}><Link href={`/memories/${x.id}`} className="underline">{x.title}</Link></p>)}</div></section>)}</div>:<div className="empty-frame mt-10">The places from published stories will appear here when friends choose to share their names.</div>}</main>;
}
