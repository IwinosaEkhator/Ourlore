import { NextResponse } from 'next/server';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
export async function GET(_request:Request,{params}:{params:Promise<{kind:string}>}) {
  const {membership}=await requireStudioMembership();
  const {kind}=await params;
  if (!['logo','cover','portrait'].includes(kind)) return new NextResponse(null,{status:404});
  const db=await createSupabaseServerClient();
  const {data:g}=await db.from('groups').select('logo_path,cover_path,portrait_path').eq('id',membership.group_id).single();
  const path=g?.[`${kind}_path` as keyof typeof g];
  if (!path || !path.startsWith(`groups/${membership.group_id}/`)) return new NextResponse(null,{status:404});
  const {data,error}=await createAdminClient().storage.from('ourlore-media').download(path);
  if (error || !data) return new NextResponse(null,{status:404});
  return new NextResponse(data,{headers:{'Content-Type':data.type || 'image/jpeg','Cache-Control':'private, max-age=60'}});
}
