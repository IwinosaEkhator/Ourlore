import { notFound } from 'next/navigation';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { MemoryForm } from '@/components/memory-form';
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{error?:string}>}) {
  const {user,membership}=await requireStudioMembership();
  const {id}=await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db=await createSupabaseServerClient();
  const {data:album}=await db.from('memories').select('id,title,story,starts_at,location_name,latitude,longitude,category,visibility,recap_location_public,public_location_name_consent').eq('id',id).eq('group_id',membership.group_id).eq('creator_id',user.id).maybeSingle();
  if (!album) notFound();
  const [{data:members},{data:attendees}]=await Promise.all([
    db.from('group_memberships').select('user_id').eq('group_id',membership.group_id).eq('status','active'),
    db.from('memory_attendees').select('user_id').eq('memory_id',id).eq('group_id',membership.group_id),
  ]);
  const ids=(members??[]).map(x=>x.user_id);
  const {data:friends}=ids.length?await db.from('studio_profiles').select('user_id,display_name,nickname').in('user_id',ids):{data:[]};
  return <MemoryForm album={album} friends={friends??[]} attendees={(attendees??[]).map(x=>x.user_id)} error={(await searchParams).error}/>;
}
