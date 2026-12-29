import { NextResponse } from 'next/server';
import { getStudioMembership } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { removeOrQueue } from '@/services/media-cleanup';
import { MAX_RECAP_AUDIO_BYTES,detectRecapAudio } from '@/features/recaps/audio-validation';

const yearFrom=(raw:string)=>/^\d{4}$/.test(raw)&&Number(raw)>=1900&&Number(raw)<=2200?Number(raw):null;
async function owner(){const session=await getStudioMembership();return session?.membership.role==='owner'?session:null;}
function sameOrigin(request:Request){try{return new URL(request.headers.get('origin')||'').host===request.headers.get('host');}catch{return false;}}
export async function POST(request:Request,{params}:{params:Promise<{year:string}>}){
  if(!sameOrigin(request))return NextResponse.json({error:'Origin rejected.'},{status:403});
  const session=await owner();if(!session)return NextResponse.json({error:'Owner access required.'},{status:403});
  const year=yearFrom((await params).year);if(!year)return NextResponse.json({error:'Invalid year.'},{status:400});
  if(Number(request.headers.get('content-length'))>MAX_RECAP_AUDIO_BYTES+100_000)return NextResponse.json({error:'Audio is too large.'},{status:413});
  const form=await request.formData().catch(()=>null);const file=form?.get('audio');
  if(!(file instanceof File)||file.size<16||file.size>MAX_RECAP_AUDIO_BYTES)return NextResponse.json({error:'Choose an audio file under 4 MB.'},{status:400});
  const basis=form?.get('rights_basis');const note=String(form?.get('license_note')??'').trim().slice(0,300);
  if(form?.get('rights_confirmed')!=='yes'||!['original','licensed'].includes(String(basis))||(basis==='licensed'&&!note))return NextResponse.json({error:'Confirm your rights and provide a licence reference if applicable.'},{status:400});
  const bytes=new Uint8Array(await file.arrayBuffer());const mime=detectRecapAudio(bytes);
  const declared=file.type==='audio/x-wav'?'audio/wav':file.type==='audio/mp3'?'audio/mpeg':file.type;
  if(!mime||mime!==declared)return NextResponse.json({error:'Only valid MP3, WAV or Ogg audio is accepted.'},{status:400});
  const db=createAdminClient(),groupId=session.membership.group_id;
  const {data:recap}=await db.from('yearly_recaps').select('id,audio_path').eq('group_id',groupId).eq('year',year).is('person_id',null).maybeSingle();if(!recap)return NextResponse.json({error:'Recap unavailable.'},{status:404});
  const path=`${groupId}/${year}/${crypto.randomUUID()}.audio`;
  const upload=await db.storage.from('recap-audio').upload(path,bytes,{contentType:mime,upsert:false});if(upload.error)return NextResponse.json({error:'Audio upload failed.'},{status:500});
  let query=db.from('yearly_recaps').update({audio_path:path,audio_mime:mime,audio_publish_consent:false,audio_rights_attested_at:new Date().toISOString(),audio_rights_basis:basis,audio_license_note:basis==='licensed'?note:null,updated_at:new Date().toISOString()}).eq('id',recap.id).eq('group_id',groupId);
  query=recap.audio_path?query.eq('audio_path',recap.audio_path):query.is('audio_path',null);
  const {data:updated,error}=await query.select('id').maybeSingle();
  if(error||!updated){await removeOrQueue([{bucket:'recap-audio',path}]);return NextResponse.json({error:'Recap changed during upload. Try again.'},{status:409});}
  if(recap.audio_path)await removeOrQueue([{bucket:'recap-audio',path:recap.audio_path}]);
  return NextResponse.json({ok:true});
}
export async function DELETE(request:Request,{params}:{params:Promise<{year:string}>}){
  if(!sameOrigin(request))return NextResponse.json({error:'Origin rejected.'},{status:403});
  const session=await owner();if(!session)return NextResponse.json({error:'Owner access required.'},{status:403});const year=yearFrom((await params).year);if(!year)return NextResponse.json({error:'Invalid year.'},{status:400});
  const db=createAdminClient(),groupId=session.membership.group_id;const {data:recap}=await db.from('yearly_recaps').select('id,audio_path').eq('group_id',groupId).eq('year',year).is('person_id',null).maybeSingle();if(!recap)return NextResponse.json({error:'Recap unavailable.'},{status:404});
  if(recap.audio_path){const {data:updated,error}=await db.from('yearly_recaps').update({audio_path:null,audio_mime:null,audio_publish_consent:false,audio_rights_attested_at:null,audio_rights_basis:null,audio_license_note:null,updated_at:new Date().toISOString()}).eq('id',recap.id).eq('group_id',groupId).eq('audio_path',recap.audio_path).select('id').maybeSingle();if(error||!updated)return NextResponse.json({error:'Could not remove audio.'},{status:409});await removeOrQueue([{bucket:'recap-audio',path:recap.audio_path}]);}
  return NextResponse.json({ok:true});
}
export async function GET(_request:Request,{params}:{params:Promise<{year:string}>}){
  const session=await getStudioMembership();if(!session)return new Response(null,{status:401});const year=yearFrom((await params).year);if(!year)return new Response(null,{status:404});
  const groupId=session.membership.group_id;const db=createAdminClient();const {data:recap}=await db.from('yearly_recaps').select('audio_path').eq('group_id',groupId).eq('year',year).is('person_id',null).maybeSingle();
  if(!recap?.audio_path?.startsWith(`${groupId}/${year}/`)||!recap.audio_path.endsWith('.audio'))return new Response(null,{status:404});
  const {data}=await db.storage.from('recap-audio').createSignedUrl(recap.audio_path,60);if(!data?.signedUrl)return new Response(null,{status:404});
  return new Response(null,{status:302,headers:{Location:data.signedUrl,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
}
