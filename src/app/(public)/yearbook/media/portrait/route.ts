import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublishedGroup } from '@/services/public-yearbook';
import sharp from 'sharp';
export async function GET() {
  const group=await getPublishedGroup();
  const path=group?.portrait_path;
  if (!group?.portrait_publish_consent || !path?.startsWith(`groups/${group.id}/`)) return new NextResponse(null,{status:404});
  const {data,error}=await createAdminClient().storage.from('ourlore-media').download(path);
  if (error || !data) return new NextResponse(null,{status:404});
  const safe=await sharp(await data.arrayBuffer()).rotate().resize(1800,1200,{fit:'inside'}).webp({quality:77}).toBuffer().catch(()=>null);
  if(!safe)return new NextResponse(null,{status:404});
  return new NextResponse(new Uint8Array(safe),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store'}});
}
