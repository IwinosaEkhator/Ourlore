import { NextResponse } from 'next/server';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
export async function GET(_request:Request,{params}:{params:Promise<{id:string;kind:string}>}) {
  const {membership}=await requireStudioMembership();
  const {id,kind}=await params;
  if (!/^[a-f0-9-]{36}$/i.test(id) || !['avatar','cover'].includes(kind)) return new NextResponse(null,{status:404});
  const db=await createSupabaseServerClient();
  const {data:member}=await db.from('group_memberships').select('user_id').eq('group_id',membership.group_id).eq('user_id',id).eq('status','active').maybeSingle();
  if (!member) return new NextResponse(null,{status:404});
  const {data:p}=await db.from('studio_profiles').select('avatar_path,cover_path').eq('user_id',id).maybeSingle();
  const path=kind==='avatar'?p?.avatar_path:p?.cover_path;
  if (!path || !path.startsWith(kind==='avatar'?`${id}/`:`profiles/${id}/`)) return new NextResponse(null,{status:404});
  const {data,error}=await createAdminClient().storage.from(kind==='avatar'?'avatars':'ourlore-media').download(path);
  if (error || !data) return new NextResponse(null,{status:404});
  return new NextResponse(data,{headers:{'Content-Type':data.type || 'image/jpeg','Cache-Control':'private, max-age=60'}});
}
