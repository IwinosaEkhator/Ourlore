import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { MediaUploader } from '@/components/media-uploader';

export default async function Page({params}:{params:Promise<{id:string;mediaId:string}>}) {
  const {id,mediaId}=await params;
  if(!/^[0-9a-f-]{36}$/i.test(id)||!/^[0-9a-f-]{36}$/i.test(mediaId))notFound();
  const {user,membership}=await requireStudioMembership();
  const db=await createSupabaseServerClient();
  const {data:media}=await db.from('media_items').select('id,kind,caption').eq('id',mediaId).eq('memory_id',id).eq('group_id',membership.group_id).eq('uploader_id',user.id).maybeSingle();
  if(!media)notFound();
  return <main className="py-12 pb-24"><Link href={`/studio/memories/${id}`} className="font-sans text-sm underline">Back to album</Link><h1 className="editorial-heading my-8">Replace {media.kind}.</h1><p className="muted mb-8 max-w-xl">Choose a new {media.kind}. Your tags, favorites and album cover selection stay attached to this item. Its previous file is removed after the replacement is saved.</p><MediaUploader memoryId={id} replaceId={mediaId}/></main>;
}
