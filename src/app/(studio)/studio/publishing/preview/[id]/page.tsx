import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { MediaViewer } from '@/components/media-viewer';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { membership } = await requireStudioMembership();
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const db = await createSupabaseServerClient();
  const [{ data: memory }, { data: group }] = await Promise.all([
    db.from('memories').select('id,title,story,starts_at,location_name,public_location_name_consent,visibility,published_at,cover_media_id').eq('id', id).eq('group_id', membership.group_id).maybeSingle(),
    db.from('groups').select('yearbook_published,public_sections').eq('id', membership.group_id).maybeSingle(),
  ]);
  if (!memory) notFound();
  const { data: media } = await db.from('media_items').select('id,kind,caption,duration_seconds,visibility,published_at,public_path').eq('group_id', membership.group_id).eq('memory_id', id).order('created_at');
  const approved = (media ?? []).filter(item => item.visibility === 'public' && item.published_at && item.public_path?.startsWith(`${membership.group_id}/${id}/${item.id}/public.`));
  const albumReady = memory.visibility === 'public' && Boolean(memory.published_at);
  const section = group?.public_sections as Record<string, boolean> | null;
  const albumVisible = Boolean(group?.yearbook_published && process.env.OURLORE_PUBLIC_GROUP_ID === membership.group_id && albumReady && section?.memories !== false);
  const visible = albumVisible ? approved : [];
  const photos = visible.filter(item => item.kind === 'photo').length;
  const videos = visible.filter(item => item.kind === 'video').length;
  const publicCover = visible.some(item => item.kind === 'photo' && item.id === memory.cover_media_id);
  return <main className="max-w-4xl pb-24">
    <Link className="font-sans text-sm underline underline-offset-4" href="/studio/publishing">← Back to publishing</Link>
    <header className="mt-10"><p className="eyebrow">STUDIO / PUBLICATION PREVIEW</p><h1 className="editorial-heading mt-4">{memory.title}</h1></header>
    <div className="mt-7 grid gap-4 sm:grid-cols-2">
      <section className="rounded-lg border border-[var(--line)] bg-[#eee6d9] p-5">
        <span className="inline-block bg-[var(--ink)] px-3 py-1 font-sans text-xs font-semibold text-white">Only friends</span>
        <p className="mt-4 font-sans text-sm">This Studio view includes all {media?.length ?? 0} uploads, the story, and the saved place.</p>
      </section>
      <section className="rounded-lg border border-[var(--accent)] bg-[var(--cream)] p-5">
        <span className="inline-block bg-[var(--accent)] px-3 py-1 font-sans text-xs font-semibold text-white">Visible to everyone</span>
        <p className="mt-4 font-sans text-sm">{albumVisible ? 'This album is currently available to visitors.' : 'This album is not currently visible to visitors.'}</p>
        <p className="mt-2 text-2xl">{photos} photos · {videos} videos</p>
        <p className="muted mt-2 font-sans text-xs">{albumReady ? group?.yearbook_published ? 'Counts include only files separately approved for public display.' : 'The public yearbook is closed.' : 'Publish this album to make separately approved files eligible.'}</p>
      </section>
    </div>
    <div className="mt-6 rounded-lg border border-[var(--line)] bg-white p-5 font-sans text-sm">
      <p><strong>Public story:</strong> {albumVisible ? (memory.story ? 'Visible' : 'No story added') : 'Hidden'}</p>
      <p className="mt-2"><strong>Public place:</strong> {albumVisible && memory.public_location_name_consent && memory.location_name ? memory.location_name : 'Hidden'}</p>
      <p className="mt-2"><strong>Public cover:</strong> {publicCover ? 'Approved photograph' : 'No approved cover photograph'}</p>
    </div>
    <section className="mt-12 border-t border-[var(--line)] pt-8"><p className="eyebrow">PUBLIC SELECTION</p><h2 className="mt-3 text-3xl">What visitors can see.</h2><p className="muted mt-3 font-sans text-sm">{albumVisible?'These approved files are currently visible to visitors.':'These files are approved, but visitors cannot see this album until the album and yearbook are public.'}</p>{approved.length?<div className="mt-6"><MediaViewer items={approved.map(item=>({id:item.id,kind:item.kind as 'photo'|'video',caption:item.caption||'Untitled moment',duration_seconds:item.duration_seconds}))}/></div>:<div className="empty-frame mt-6">No files have been approved for public display.</div>}</section>
    <p className="muted mt-8 font-sans text-sm">{memory.starts_at && new Date(memory.starts_at).toLocaleDateString('en-NG')} {memory.location_name}</p>
    {memory.story && <p className="detail-copy mt-6">{memory.story}</p>}
    <h2 className="mt-10 mb-4 text-3xl">All uploads in this private preview.</h2>
    {media?.length ? <MediaViewer items={media.map(item => ({ id: item.id, kind: item.kind as 'photo' | 'video', caption: `${item.caption || 'Untitled'} · ${visible.some(publicItem => publicItem.id === item.id) ? 'Visible to everyone' : 'Only friends'}`, duration_seconds: item.duration_seconds }))}/> : <div className="empty-frame">No media in this album yet.</div>}
    <Link href="/studio/publishing" className="button button-outline mt-8">Manage publication</Link>
  </main>;
}
