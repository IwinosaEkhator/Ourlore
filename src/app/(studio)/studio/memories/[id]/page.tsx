import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { MediaUploader } from '@/components/media-uploader';
import { MediaViewer } from '@/components/media-viewer';
import { FormMessage } from '@/components/auth-panel';
import { ConfirmSubmit } from '@/components/confirm-submit';
import { deleteMemory } from '@/features/memories/actions';
import { saveMediaDetails,setCover,toggleFavorite,deleteMedia } from '@/features/media/actions';
import { SubmitButton } from '@/components/submit-button';
import { MemoryInteractions } from '@/components/memory-interactions';
import { RefreshCw } from 'lucide-react';
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{notice?:string;error?:string}>}) {
  const {user,membership}=await requireStudioMembership();
  const {id}=await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db=await createSupabaseServerClient();
  const {data:memory}=await db.from('memories').select('id,title,story,starts_at,location_name,latitude,longitude,category,visibility,creator_id,cover_media_id,created_at').eq('id',id).eq('group_id',membership.group_id).maybeSingle();
  if (!memory) notFound();
  const [{data:media},{data:attendees},{data:members},{data:favorites},{data:mediaTags}]=await Promise.all([
    db.from('media_items').select('id,kind,caption,duration_seconds,uploader_id,is_group_picture,byte_size,created_at').eq('memory_id',id).eq('group_id',membership.group_id).order('created_at'),
    db.from('memory_attendees').select('user_id').eq('memory_id',id).eq('group_id',membership.group_id),
    db.from('group_memberships').select('user_id').eq('group_id',membership.group_id).eq('status','active'),
    db.from('favorite_media').select('media_id').eq('group_id',membership.group_id).eq('user_id',user.id),
    db.from('media_tags').select('media_id,user_id').eq('group_id',membership.group_id),
  ]);
  const ids=(members??[]).map(x=>x.user_id);
  const {data:profiles}=ids.length?await db.from('profiles').select('user_id,display_name,nickname').in('user_id',ids):{data:[]};
  const names=new Map((profiles??[]).map(p=>[p.user_id,p.display_name||p.nickname||'Friend']));
  const isCreator=memory.creator_id===user.id;
  const messages=await searchParams;
  return <main className="pb-24"><Link href="/studio/memories" className="font-sans text-sm underline underline-offset-4">← All memories</Link><header className="mt-9"><p className="eyebrow">{memory.category} · {memory.visibility==='public'?'Ready for publishing · still private':memory.visibility}</p><div className="mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-5"><h1 className="editorial-heading min-w-0 break-words">{memory.title}</h1>{isCreator && <Link href={`/studio/memories/${id}/edit`} className="button button-outline shrink-0">Edit album</Link>}</div></header><FormMessage notice={messages.notice} error={messages.error}/><div className={`detail-meta ${messages.notice||messages.error?'':'mt-7'}`}><p className="muted">{memory.starts_at?new Date(memory.starts_at).toLocaleString('en-NG',{day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Africa/Lagos'}):'Date not set'}{memory.location_name?` · ${memory.location_name}`:''}</p><p>Created by {names.get(memory.creator_id)||'A friend'}</p>{(attendees??[]).length>0 && <p>There with: {(attendees??[]).map(x=>names.get(x.user_id)||'Friend').join(', ')}</p>}</div>{memory.story && <p className="detail-copy mt-8">{memory.story}</p>}
    <section className="mt-12"><h2 className="mb-5 text-4xl">Moments from this day.</h2>{media?.length?<MediaViewer items={media.map(m=>({id:m.id,kind:m.kind as 'photo'|'video',caption:m.caption,duration_seconds:m.duration_seconds}))}/>:<div className="empty-frame">No photos or videos have been added yet.</div>}</section>
    {(media??[]).length>0 && <details className="mt-8"><summary className="cursor-pointer font-sans text-sm">Media captions, tags and favorites</summary><div className="mt-5 grid gap-5 sm:grid-cols-2">{(media??[]).map(item=><article className="paper-card p-5" key={item.id}><p className="font-sans text-sm">{item.kind} · Uploaded by {names.get(item.uploader_id)||'A friend'} · {(item.byte_size/1024/1024).toFixed(1)} MB</p><div className="mt-3 flex flex-wrap gap-2"><form action={toggleFavorite}><input type="hidden" name="id" value={item.id}/><SubmitButton className="button button-outline">{favorites?.some(x=>x.media_id===item.id)?'♥ Favorited':'♡ Favorite'}</SubmitButton></form>{isCreator && item.kind==='photo' && <form action={setCover}><input type="hidden" name="id" value={item.id}/><input type="hidden" name="memory_id" value={id}/><SubmitButton className="button button-outline">{memory.cover_media_id===item.id?'Current cover':'Set as cover'}</SubmitButton></form>}</div>{item.uploader_id===user.id && <><form action={saveMediaDetails} className="mt-4 space-y-3 font-sans text-sm"><input type="hidden" name="id" value={item.id}/><label className="block">Caption<input className="field mt-1" name="caption" maxLength={500} defaultValue={item.caption}/></label>{item.kind==='photo' && <label className="flex gap-2"><input type="checkbox" name="group_picture" defaultChecked={item.is_group_picture}/>Group picture</label>}<fieldset><legend>Tag friends</legend><div className="mt-2 grid max-h-28 gap-1 overflow-auto">{(profiles??[]).map(p=><label key={p.user_id} className="flex gap-2"><input type="checkbox" name="tags" value={p.user_id} defaultChecked={mediaTags?.some(t=>t.media_id===item.id && t.user_id===p.user_id)}/>{p.display_name||p.nickname}</label>)}</div></fieldset><SubmitButton>Save details</SubmitButton></form><form action={deleteMedia} className="mt-4"><input type="hidden" name="id" value={item.id}/><ConfirmSubmit message="Remove this media and its original file?">Delete media</ConfirmSubmit></form></>}</article>)}</div></details>}
    <MemoryInteractions memoryId={id} groupId={membership.group_id} userId={user.id} friends={(profiles??[]).map(p=>({user_id:p.user_id,display_name:p.display_name}))}/><div className="mt-12"><MediaUploader memoryId={id}/></div>{(media??[]).some(item=>item.uploader_id===user.id) && <section className="mt-8 rounded-lg border border-[var(--line)] bg-[var(--cream)] p-5 sm:p-7" aria-labelledby="replace-heading">
      <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#ecdfd0] text-[var(--accent)]"><RefreshCw size={18} aria-hidden="true"/></span><div><h2 id="replace-heading" className="text-2xl">Replace an upload</h2><p className="muted mt-1 font-sans text-sm">Choose one of your photos or videos to swap its file. Its caption and tags will stay.</p></div></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{(media??[]).filter(item=>item.uploader_id===user.id).map(item=><Link key={item.id} className="group flex items-center gap-3 rounded-lg border border-[var(--line)] bg-white p-2 transition hover:border-[var(--accent)] hover:bg-[#faf4ec] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]" href={`/studio/memories/${id}/replace/${item.id}`} aria-label={`Replace ${item.kind}: ${item.caption||'Untitled moment'}`}><img src={`/api/studio/media/${item.id}?variant=preview`} alt="" className="size-16 shrink-0 rounded object-cover"/><span className="min-w-0 flex-1 font-sans"><span className="block truncate text-sm font-semibold">{item.caption||'Untitled moment'}</span><span className="muted mt-1 block text-xs capitalize">{item.kind} · Replace file</span></span><RefreshCw size={16} className="mr-2 shrink-0 text-[var(--accent)]" aria-hidden="true"/></Link>)}</div>
    </section>}{isCreator && <form action={deleteMemory} className="mt-10"><input type="hidden" name="id" value={id}/><ConfirmSubmit message="Delete this album and every photo and video in it? This cannot be undone.">Delete album</ConfirmSubmit></form>}
  </main>;
}
