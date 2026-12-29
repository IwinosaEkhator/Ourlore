import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublishedGroup } from '@/services/public-yearbook';
import sharp from 'sharp';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const group=await getPublishedGroup();
  const {id}=await params;
  if (!group || !/^[a-f0-9-]{36}$/i.test(id)) return new NextResponse(null,{status:404});
  const admin=createAdminClient();
  const {data:member}=await admin.from('group_memberships').select('user_id').eq('group_id',group.id).eq('user_id',id).eq('status','active').maybeSingle();
  if (!member) return new NextResponse(null,{status:404});
  const {data:p}=await admin.from('profiles').select('avatar_path').eq('user_id',id).eq('yearbook_visible',true).eq('onboarding_complete',true).maybeSingle();
  if (!p?.avatar_path?.startsWith(`${id}/`)) return new NextResponse(null,{status:404});
  const {data,error}=await admin.storage.from('avatars').download(p.avatar_path);
  if (error || !data) return new NextResponse(null,{status:404});
  const safe=await sharp(await data.arrayBuffer()).rotate().resize(600,600,{fit:'cover'}).webp({quality:76}).toBuffer().catch(()=>null);
  if(!safe)return new NextResponse(null,{status:404});
  return new NextResponse(new Uint8Array(safe),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store'}});
}
