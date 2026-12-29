import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { MediaViewer } from '@/components/media-viewer';
export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {membership}=await requireStudioMembership();const {id}=await params;
  if(!/^[a-f0-9-]{36}$/i.test(id))notFound();
  const db=await createSupabaseServerClient();
  const {data:memory}=await db.from('memories').select('id,title,story,starts_at,location_name,visibility').eq('id',id).eq('group_id',membership.group_id).maybeSingle();
  if(!memory)notFound();
  const {data:media}=await db.from('media_items').select('id,kind,caption,duration_seconds,visibility').eq('group_id',membership.group_id).eq('memory_id',id).order('created_at');
  return <main className="max-w-4xl pb-24"><Link className="font-sans text-sm underline underline-offset-4" href="/studio/publishing">← Back to publishing</Link><header className="mt-10"><p className="eyebrow">STUDIO PREVIEW · {memory.visibility}</p><h1 className="editorial-heading mt-4">{memory.title}</h1></header><p className="muted mt-6 font-sans text-sm">{memory.location_name} {memory.starts_at&&new Date(memory.starts_at).toLocaleDateString('en-NG')}</p>{memory.story&&<p className="detail-copy mt-9">{memory.story}</p>}<p className="mt-10 mb-6 font-sans text-sm">Only media separately marked public appears on the public album. This Studio preview also shows private uploads for review.</p>{media?.length?<MediaViewer items={media.map(x=>({id:x.id,kind:x.kind as 'photo'|'video',caption:`${x.caption} · ${x.visibility}`,duration_seconds:x.duration_seconds}))}/>:<div className="empty-frame">No media in this album yet.</div>}</main>;
}
