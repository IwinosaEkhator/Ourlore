import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getPublishedGroup,getPublicMemory,getPublicMedia,sectionVisible } from '@/services/public-yearbook';
import { PublicMediaViewer } from '@/components/public-media-viewer';
import { YearbookShare } from '@/components/yearbook-share';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata> {
  const {slug}=await params;const group=await getPublishedGroup();const memory=group&&sectionVisible(group,'memories')?await getPublicMemory(group,slug):null;
  if(!memory)return {title:'Memory unavailable',robots:{index:false}};
  const description=memory.story.slice(0,160)||`A memory from ${group!.name}.`;
  return {title:`${memory.title} · ${group!.name}`,description,openGraph:{title:memory.title,description,images:[{url:`/yearbook/preview/${memory.id}`}]}};
}
export default async function Page({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;const group=await getPublishedGroup();
  if(!group||!sectionVisible(group,'memories'))notFound();
  const memory=await getPublicMemory(group,slug);if(!memory)notFound();
  const media=await getPublicMedia(group,{memoryId:slug});
  const lead=memory.cover_media_id?{id:memory.cover_media_id,caption:memory.cover_caption}:media.items.find(item=>item.kind==='photo');
  const date=memory.starts_at?new Date(memory.starts_at).toLocaleDateString('en-NG',{day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Lagos'}):'A day to remember';
  return <main className="pb-24"><div className="yearbook-content pt-8"><Link className="memory-back" href="/memories">← All memories</Link></div>
    <header className="yearbook-content memory-intro"><div><p className="eyebrow">{group.name} / {memory.category}</p><h1 className="editorial-heading mt-5">{memory.title}</h1></div><div className="memory-meta"><span>{date}</span>{memory.location_name&&<span>{memory.location_name}</span>}</div></header>
    {lead&&<figure className="memory-lead"><img src={`/yearbook/media/${lead.id}`} alt={lead.caption||`A photograph from ${memory.title}`}/><figcaption>{lead.caption||memory.title} · {date}</figcaption></figure>}
    <div className="yearbook-content memory-narrative"><div><p className="eyebrow">The story</p><p className="muted mt-3 font-sans text-sm">{date}{memory.location_name?` · ${memory.location_name}`:''}</p></div><div>{memory.story?<p className="detail-copy whitespace-pre-line">{memory.story}</p>:<p className="detail-copy">A day we wanted to keep.</p>}<div className="mt-8"><YearbookShare path={`/memories/${memory.id}`} title={memory.title}/></div></div></div>
    <section className="yearbook-content mt-12 border-t border-[#d9cfc0] pt-10"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">From the album</p><h2 className="editorial-heading mt-3">Little pieces of the day.</h2></div><span className="muted font-sans text-sm tabular-nums">{media.items.length} {media.items.length===1?'moment':'moments'}</span></div>{media.items.length?<PublicMediaViewer items={media.items}/>:<div className="empty-frame">No photographs or videos have been published from this day yet.</div>}</section>
  </main>;
}
