import { NextRequest,NextResponse } from 'next/server';
import { getStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const session=await getStudioMembership();
  if (!session) return new NextResponse(null,{status:401});
  const {id}=await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse(null,{status:404});
  const db=await createSupabaseServerClient();
  const {data:media}=await db.from('media_items').select('original_path,preview_path,mime_type').eq('id',id).eq('group_id',session.membership.group_id).maybeSingle();
  if (!media) return new NextResponse(null,{status:404});
  const preview=request.nextUrl.searchParams.get('variant')==='preview';
  const path=preview?media.preview_path:media.original_path;
  const prefix=`${session.membership.group_id}/`;
  if (!path?.startsWith(prefix)) return new NextResponse(null,{status:404});
  const bucket=preview?'memory-previews':'memory-originals';
  const download=request.nextUrl.searchParams.has('download');
  const extension=media.mime_type==='image/jpeg'?'jpg':media.mime_type==='image/png'?'png':media.mime_type==='image/webp'?'webp':media.mime_type==='video/mp4'?'mp4':'webm';
  const {data,error}=await createAdminClient().storage.from(bucket).createSignedUrl(path,download?60:300,download?{download:`ourlore-${id}.${extension}`}:{ });
  if (error || !data?.signedUrl) return new NextResponse(null,{status:404});
  return NextResponse.redirect(data.signedUrl,{headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
}
