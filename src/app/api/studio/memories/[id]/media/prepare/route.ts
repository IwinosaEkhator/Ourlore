import { randomUUID } from 'node:crypto';
import { NextRequest,NextResponse } from 'next/server';
import { getStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isValidMediaSize } from '@/features/media/validation';
import { consumeRateLimit } from '@/lib/rate-limit';
export const runtime='nodejs';
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const session=await getStudioMembership();if(!session)return NextResponse.json({error:'Sign in first.'},{status:401});
  if(!await consumeRateLimit('upload_prepare',session.user.id,30,3600))return NextResponse.json({error:'Upload limit reached. Try again later.'},{status:429});
  const origin=request.headers.get('origin');if(!origin||new URL(origin).host!==request.headers.get('host'))return NextResponse.json({error:'Origin rejected.'},{status:403});
  const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:'Album unavailable.'},{status:404});
  const input=await request.json().catch(()=>null);
  const mime=input?.mime;
  const kind=['image/jpeg','image/png','image/webp'].includes(mime)?'photo':['video/mp4','video/webm'].includes(mime)?'video':null;
  const size=Number(input?.size);
  const maxVideo=Math.min(50,Math.max(1,Number(process.env.OURLORE_MAX_VIDEO_MB)||50))*1024*1024;
  if(!kind||!Number.isSafeInteger(size)||!isValidMediaSize(kind,size,maxVideo))return NextResponse.json({error:'Unsupported file or size.'},{status:400});
  const db=await createSupabaseServerClient();
  const {data:album}=await db.from('memories').select('id').eq('id',id).eq('group_id',session.membership.group_id).maybeSingle();
  if(!album)return NextResponse.json({error:'Album unavailable.'},{status:404});
  const replaceId=typeof input?.replaceId==='string'&&/^[0-9a-f-]{36}$/i.test(input.replaceId)?input.replaceId:null;
  if(input?.replaceId&&!replaceId)return NextResponse.json({error:'Media unavailable.'},{status:404});
  if(replaceId){
    const {data:previous}=await db.from('media_items').select('id,kind').eq('id',replaceId).eq('memory_id',id).eq('group_id',session.membership.group_id).eq('uploader_id',session.user.id).maybeSingle();
    if(!previous||previous.kind!==kind)return NextResponse.json({error:'Only the uploader can replace media with the same type.'},{status:403});
  }
  const admin=createAdminClient();
  const {count}=await admin.from('media_upload_intents').select('id',{head:true,count:'exact'}).eq('group_id',session.membership.group_id).eq('uploader_id',session.user.id).is('finalized_at',null).gte('created_at',new Date(Date.now()-2*3600000).toISOString());
  if((count??0)>=8)return NextResponse.json({error:'Finish or wait for pending uploads before starting more.'},{status:429});
  const {data:group}=await db.from('groups').select('media_limit_bytes').eq('id',session.membership.group_id).single();
  const {data:used}=await db.from('media_items').select('byte_size,preview_bytes').eq('group_id',session.membership.group_id).limit(1000);
  const {data:pending}=await admin.from('media_upload_intents').select('expected_bytes').eq('group_id',session.membership.group_id).is('finalized_at',null).gte('created_at',new Date(Date.now()-2*3600000).toISOString()).limit(1000);
  const estimated=(used??[]).reduce((n,x)=>n+x.byte_size+x.preview_bytes,0)+(pending??[]).reduce((n,x)=>n+x.expected_bytes,0);
  if(estimated+size>(group?.media_limit_bytes??314572800))return NextResponse.json({error:'Group storage limit reached.'},{status:409});
  const mediaId=randomUUID();const ext=mime==='image/jpeg'?'jpg':mime==='image/png'?'png':mime==='image/webp'?'webp':mime==='video/mp4'?'mp4':'webm';
  const path=`${session.membership.group_id}/${id}/${replaceId??mediaId}/original.${mediaId}.${ext}`;
  const {error:insertError}=await admin.from('media_upload_intents').insert({id:mediaId,group_id:session.membership.group_id,memory_id:id,uploader_id:session.user.id,kind,mime_type:mime,expected_bytes:size,original_path:path,replaces_media_id:replaceId});
  if(insertError)return NextResponse.json({error:'Unable to prepare upload.'},{status:503});
  const {data:signed,error}=await admin.storage.from('memory-originals').createSignedUploadUrl(path);
  if(error||!signed){await admin.from('media_upload_intents').delete().eq('id',mediaId);return NextResponse.json({error:'Unable to prepare upload.'},{status:503});}
  return NextResponse.json({id:mediaId,url:signed.signedUrl});
}
