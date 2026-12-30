import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { MemoryForm } from '@/components/memory-form';
export default async function Page({searchParams}:{searchParams:Promise<{error?:string}>}) {
  const {membership}=await requireStudioMembership();
  const db=await createSupabaseServerClient();
  const {data:members}=await db.from('group_memberships').select('user_id').eq('group_id',membership.group_id).eq('status','active');
  const ids=(members??[]).map(m=>m.user_id);
  const {data:friends}=ids.length?await db.from('studio_profiles').select('user_id,display_name,nickname').in('user_id',ids):{data:[]};
  return <MemoryForm friends={friends??[]} error={(await searchParams).error}/>;
}
