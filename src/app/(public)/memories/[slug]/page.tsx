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
  return <main className="yearbook-content py-14 pb-24"><Link className="font-sans text-sm underline underline-offset-4" href="/memories">← All memories</Link><header className="mt-10"><p className="eyebrow">{memory.category} · {memory.starts_at?new Date(memory.starts_at).toLocaleDateString('en-NG',{day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Lagos'}):'A day to remember'}</p><h1 className="editorial-heading mt-4">{memory.title}</h1></header>{memory.location_name&&<p className="muted mt-6 font-sans text-sm">{memory.location_name}</p>}{memory.story&&<p className="detail-copy mt-9">{memory.story}</p>}<div className="mt-9"><YearbookShare path={`/memories/${memory.id}`} title={memory.title}/></div><section className="mt-16"><h2 className="mb-6 text-4xl">Moments from this day.</h2>{media.items.length?<PublicMediaViewer items={media.items}/>:<div className="empty-frame">No media has been approved for this album.</div>}</section></main>;
}
