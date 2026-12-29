import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublishedGroup,getPublicMemory,sectionVisible } from '@/services/public-yearbook';
import { mayExposePublicMedia } from '@/lib/publication-access';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const group=await getPublishedGroup();const {id}=await params;
  if(!group||!/^[a-f0-9-]{36}$/i.test(id))return new NextResponse(null,{status:404});
  const admin=createAdminClient();
  const {data:item}=await admin.from('media_items').select('memory_id,kind,public_path,preview_path,visibility,published_at').eq('id',id).eq('group_id',group.id).maybeSingle();
  if(!item||!sectionVisible(group,item.kind==='photo'?'photos':'videos'))return new NextResponse(null,{status:404});
  const album=await getPublicMemory(group,item.memory_id);
  if(!mayExposePublicMedia({yearbookEnabled:group.yearbook_published,albumPublic:Boolean(album),mediaPublic:item.visibility==='public'&&Boolean(item.published_at),path:item.public_path,groupId:group.id,memoryId:item.memory_id,mediaId:id}))return new NextResponse(null,{status:404});
  const preview=new URL(request.url).searchParams.get('variant')==='preview';
  if(preview&&!item.preview_path?.startsWith(`${group.id}/${item.memory_id}/${id}/preview.`))return new NextResponse(null,{status:404});
  const {data,error}=await admin.storage.from(preview?'memory-previews':'yearbook-copies').createSignedUrl(preview?item.preview_path!:item.public_path!,15);
  if(error||!data?.signedUrl)return new NextResponse(null,{status:404});
  return NextResponse.redirect(data.signedUrl,{headers:{'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'}});
}
