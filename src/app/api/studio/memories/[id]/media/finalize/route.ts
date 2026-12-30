import sharp from 'sharp';
import { NextRequest,NextResponse } from 'next/server';
import { getStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { detectMedia,isValidMediaSize,plausibleVideoContainer } from '@/features/media/validation';
import { removeOrQueue } from '@/services/media-cleanup';
import { logServerError } from '@/lib/server-log';
export const runtime='nodejs';
function fail(error:string,status=400){return NextResponse.json({error},{status});}
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const session=await getStudioMembership();if(!session)return fail('Sign in first.',401);
  const origin=request.headers.get('origin');if(!origin||new URL(origin).host!==request.headers.get('host'))return fail('Origin rejected.',403);
  if(Number(request.headers.get('content-length')||0)>3_000_000)return fail('Thumbnail too large.',413);
  const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return fail('Album unavailable.',404);
  const form=await request.formData().catch(()=>null);const mediaId=String(form?.get('id')??'');
  if(!/^[0-9a-f-]{36}$/i.test(mediaId))return fail('Upload unavailable.',404);
  const admin=createAdminClient();
  const {data:intent}=await admin.from('media_upload_intents').select('*').eq('id',mediaId).eq('group_id',session.membership.group_id).eq('memory_id',id).eq('uploader_id',session.user.id).is('finalized_at',null).gte('created_at',new Date(Date.now()-2*3600000).toISOString()).maybeSingle();
  if(!intent)return fail('Upload expired or already saved.',409);
  const {data:blob,error:downloadError}=await admin.storage.from('memory-originals').download(intent.original_path);
  if(downloadError||!blob){logServerError('upload_download_failed',downloadError,{group_id:session.membership.group_id});return fail('Upload was not received. Retry.',409);}
  const bytes=new Uint8Array(await blob.arrayBuffer());
  const mime=detectMedia(bytes);
  if(mime!==intent.mime_type||bytes.length!==intent.expected_bytes||!isValidMediaSize(intent.kind,bytes.length)||(intent.kind==='video'&&!plausibleVideoContainer(bytes,mime??''))) {
    await removeOrQueue([{bucket:'memory-originals',path:intent.original_path}]);
    await admin.from('media_upload_intents').delete().eq('id',mediaId);
    return fail('File did not pass validation.',400);
  }
  let preview:Buffer;
  try {
    if(intent.kind==='photo') {
      const meta=await sharp(bytes,{limitInputPixels:40_000_000,failOn:'error'}).metadata();
      if(!meta.width||!meta.height||!['jpeg','png','webp'].includes(meta.format))throw Error('Invalid image');
      preview=await sharp(bytes,{limitInputPixels:40_000_000}).rotate().resize(1600,1600,{fit:'inside',withoutEnlargement:true}).webp({quality:74}).toBuffer();
    } else {
      const thumb=form?.get('thumbnail');if(!(thumb instanceof File)||thumb.size<100||thumb.size>2_097_152)throw Error('Thumbnail required');
      const thumbBytes=new Uint8Array(await thumb.arrayBuffer());if(!detectMedia(thumbBytes)?.startsWith('image/'))throw Error('Invalid thumbnail');
      preview=await sharp(thumbBytes,{limitInputPixels:10_000_000,failOn:'error'}).resize(960,960,{fit:'inside',withoutEnlargement:true}).webp({quality:72}).toBuffer();
    }
  } catch (error) {logServerError('upload_processing_failed',error,{group_id:session.membership.group_id});return fail('Could not process media. Retry or choose a different file.');}
  if(preview.length>2_097_152)return fail('Preview too large.');
  const caption=String(form?.get('caption')??'').trim();if(caption.length>500)return fail('Caption too long.');
  const duration=Number(form?.get('duration_seconds')??0);if(intent.kind==='video'&&(!Number.isFinite(duration)||duration<0||duration>86400))return fail('Invalid duration.');
  const targetId=intent.replaces_media_id??mediaId;
  const previewPath=`${session.membership.group_id}/${id}/${targetId}/preview.${mediaId}.webp`;
  const uploaded=await admin.storage.from('memory-previews').upload(previewPath,preview,{contentType:'image/webp',cacheControl:'0',upsert:false});
  if(uploaded.error){logServerError('upload_preview_failed',uploaded.error,{group_id:session.membership.group_id});return fail('Preview upload failed. Retry.',503);}
  const db=await createSupabaseServerClient();
  const {data:previous}=intent.replaces_media_id?await db.from('media_items').select('id,kind,original_path,preview_path,public_path,visibility').eq('id',targetId).eq('memory_id',id).eq('group_id',session.membership.group_id).eq('uploader_id',session.user.id).maybeSingle():{data:null};
  if(intent.replaces_media_id&&(!previous||previous.kind!==intent.kind)){
    await removeOrQueue([{bucket:'memory-originals',path:intent.original_path},{bucket:'memory-previews',path:previewPath}]);
    await admin.from('media_upload_intents').delete().eq('id',mediaId);
    return fail('Media can no longer be replaced.',409);
  }
  const values={group_id:session.membership.group_id,memory_id:id,uploader_id:session.user.id,kind:intent.kind,original_path:intent.original_path,preview_path:previewPath,mime_type:mime,byte_size:bytes.length,preview_bytes:preview.length,duration_seconds:intent.kind==='video'?duration:null,caption,is_group_picture:intent.kind==='photo'&&form?.get('group_picture')==='true'};
  const query=previous?admin.from('media_items').update({...values,visibility:'private',published_at:null,public_path:null,highlight_rank:null}).eq('id',targetId).eq('group_id',session.membership.group_id).eq('uploader_id',session.user.id):admin.from('media_items').insert({id:targetId,...values});
  const {data:row,error}=await query.select('id').maybeSingle();
  if(error||!row) {
    logServerError('upload_save_failed',error,{group_id:session.membership.group_id});
    const {data:existing}=await db.from('media_items').select('id,original_path').eq('id',targetId).eq('group_id',session.membership.group_id).maybeSingle();
    if(existing?.original_path===intent.original_path)return NextResponse.json({id:targetId,kind:intent.kind});
    await removeOrQueue([{bucket:'memory-originals',path:intent.original_path},{bucket:'memory-previews',path:previewPath}]);
    await admin.from('media_upload_intents').delete().eq('id',mediaId);
    return fail('Could not save media. Check storage usage.',409);
  }
  await admin.from('media_upload_intents').update({finalized_at:new Date().toISOString()}).eq('id',mediaId);
  if(previous?.visibility==='public')await admin.from('publication_events').insert({group_id:session.membership.group_id,actor_id:session.user.id,target_type:'media',target_id:targetId,action:'unpublished'});
  if(previous)await removeOrQueue([{bucket:'memory-originals',path:previous.original_path},...(previous.preview_path?[{bucket:'memory-previews' as const,path:previous.preview_path}]:[]),...(previous.public_path?[{bucket:'yearbook-copies' as const,path:previous.public_path}]:[])]);
  return NextResponse.json({id:targetId,kind:intent.kind});
}
