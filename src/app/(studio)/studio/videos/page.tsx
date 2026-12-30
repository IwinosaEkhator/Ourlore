import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { listMedia } from '@/services/memory-archive';
import { MediaGallery,type GalleryFilters } from '@/components/media-gallery';
export default async function Page({searchParams}:{searchParams:Promise<GalleryFilters>}) {
  const {user,membership}=await requireStudioMembership();const filters=await searchParams;
  const result=await listMedia(membership.group_id,'video',filters,user.id);
  const db=await createSupabaseServerClient();const {data:members}=await db.from('group_memberships').select('user_id').eq('group_id',membership.group_id).eq('status','active');
  const ids=(members??[]).map(x=>x.user_id);const {data:friends}=ids.length?await db.from('studio_profiles').select('user_id,display_name').in('user_id',ids):{data:[]};
  return <MediaGallery kind="video" items={result.items.map(x=>({...x,kind:'video'}))} count={result.count} page={result.page} filters={filters} friends={friends??[]}/>;
}
