import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getPublishedGroup,getPublishedPeople,getPublicMedia,sectionVisible } from '@/services/public-yearbook';
import { PublicMediaViewer } from '@/components/public-media-viewer';
import { createAdminClient } from '@/lib/supabase/admin';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata> {
  const group=await getPublishedGroup();const {id}=await params;
  const person=group&&sectionVisible(group,'people')?(await getPublishedPeople(group.id)).find(p=>p.id===id):null;
  return person?{title:`${person.name} · ${group!.name}`,description:person.biography?.slice(0,160)||`A friend in ${group!.name}.`}:{title:'Profile unavailable',robots:{index:false}};
}
export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;const group=await getPublishedGroup();if(!group||!sectionVisible(group,'people'))notFound();
  const person=(await getPublishedPeople(group.id)).find(p=>p.id===id);if(!person)notFound();
  const tagged=await getPublicMedia(group,{friend:id});
  const {data:attendance}=await createAdminClient().from('memory_attendees').select('memory_id').eq('group_id',group.id).eq('user_id',id).limit(500);
  const memoryIds=[...new Set([...(attendance??[]).map(x=>x.memory_id),...tagged.items.map(x=>x.memory_id)])];
  const {data:memories}=memoryIds.length&&sectionVisible(group,'memories')?await createAdminClient().from('memories').select('id,title,starts_at').eq('group_id',group.id).eq('visibility','public').not('published_at','is',null).in('id',memoryIds).limit(100):{data:[]};
  return <main className="yearbook-content public-profile min-h-[65vh] py-16 md:py-24"><Link className="font-sans text-sm underline" href="/people">Our people</Link><div className="public-profile-intro mt-14">{person.hasAvatar&&<img src={`/yearbook/media/profile/${id}`} alt="" className="public-profile-portrait object-cover"/>}<p className="eyebrow mt-8">One of our people</p><h1 className="editorial-heading mt-3">{person.name}</h1>{person.nickname&&person.nickname!==person.name&&<p className="muted mt-3 font-sans">{person.nickname}</p>}{person.biography&&<p className="mt-8 text-xl leading-relaxed">{person.biography}</p>}{person.quote&&<blockquote className="mt-8 text-2xl italic">“{person.quote}”</blockquote>}</div><section className="mt-16"><h2 className="mb-6 text-4xl">Published memories.</h2>{memories?.length?<div className="grid gap-4 sm:grid-cols-2">{memories.map(m=><Link href={`/memories/${m.id}`} className="paper-card p-6 text-2xl" key={m.id}>{m.title}<span className="muted mt-2 block font-sans text-xs">{m.starts_at&&new Date(m.starts_at).toLocaleDateString('en-NG')}</span></Link>)}</div>:<div className="empty-frame">No published memories yet.</div>}</section><section className="mt-16"><h2 className="mb-6 text-4xl">Shared moments.</h2>{tagged.items.length?<PublicMediaViewer items={tagged.items}/>:<div className="empty-frame">No published tagged moments yet.</div>}</section></main>;
}
