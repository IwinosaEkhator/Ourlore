import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
export type ArchiveFilters={q?:string;year?:string;month?:string;location?:string;friend?:string;media?:string;sort?:string;page?:string;view?:string};
export async function listMemories(groupId:string,filters:ArchiveFilters) {
  const db=await createSupabaseServerClient();
  const page=Math.min(100,Math.max(1,Number(filters.page)||1));
  const pageSize=12;
  let ids:string[]|null=null;
  if (filters.friend && /^[0-9a-f-]{36}$/i.test(filters.friend)) {
    const [{data:attended},{data:tags}]=await Promise.all([
      db.from('memory_attendees').select('memory_id').eq('group_id',groupId).eq('user_id',filters.friend).limit(1000),
      db.from('media_tags').select('media_id').eq('group_id',groupId).eq('user_id',filters.friend).limit(1000),
    ]);
    const taggedIds=(tags??[]).map(x=>x.media_id);
    const {data:taggedMedia}=taggedIds.length?await db.from('media_items').select('memory_id').eq('group_id',groupId).in('id',taggedIds).limit(1000):{data:[]};
    ids=[...new Set([...(attended??[]).map(x=>x.memory_id),...(taggedMedia??[]).map(x=>x.memory_id)])];
  }
  if (filters.media==='photo' || filters.media==='video') {
    const {data}=await db.from('media_items').select('memory_id').eq('group_id',groupId).eq('kind',filters.media).limit(1000);
    const mediaIds=new Set((data??[]).map(x=>x.memory_id));
    ids=ids?ids.filter(x=>mediaIds.has(x)):[...mediaIds];
  }
  if (ids && !ids.length) return {items:[],count:0,page,pageSize};
  let query=db.from('memories').select('id,title,story,starts_at,location_name,category,visibility,creator_id,cover_media_id,created_at',{count:'exact'}).eq('group_id',groupId);
  if (ids) query=query.in('id',ids);
  const q=filters.q?.trim().slice(0,80).replace(/[(),.*%_]/g,' ');
  if (q) query=query.or(`title.ilike.%${q}%,story.ilike.%${q}%,location_name.ilike.%${q}%`);
  if (filters.location) query=query.ilike('location_name',`%${filters.location.slice(0,80).replace(/[%_]/g,'')}%`);
  const year=Number(filters.year),month=Number(filters.month);
  if (year>=1990 && year<=2100) {
    const start=month>=1 && month<=12?`${year}-${String(month).padStart(2,'0')}-01`:`${year}-01-01`;
    const end=month>=1 && month<=12?new Date(Date.UTC(year,month,1)).toISOString():`${year+1}-01-01`;
    query=query.gte('starts_at',start).lt('starts_at',end);
  }
  const ascending=filters.sort==='oldest';
  const order=filters.sort==='added'?'created_at':'starts_at';
  const {data,count,error}=await query.order(order,{ascending,nullsFirst:false}).order('id').range((page-1)*pageSize,page*pageSize-1);
  if (error) return {items:[],count:0,page,pageSize,error:error.message};
  return {items:data??[],count:count??0,page,pageSize};
}
export async function listMedia(groupId:string,kind:'photo'|'video',filters:{page?:string;collection?:string;q?:string;friend?:string},userId:string) {
  const db=await createSupabaseServerClient();
  const page=Math.min(100,Math.max(1,Number(filters.page)||1));
  const offset=(page-1)*24;
  let ids:string[]|null=null;
  if (filters.collection==='favorites') {
    const {data}=await db.from('favorite_media').select('media_id').eq('group_id',groupId).eq('user_id',userId).limit(1000);
    ids=(data??[]).map(x=>x.media_id);
  }
  if (filters.friend && /^[0-9a-f-]{36}$/i.test(filters.friend)) {
    const {data}=await db.from('media_tags').select('media_id').eq('group_id',groupId).eq('user_id',filters.friend).limit(1000);
    const tagged=new Set((data??[]).map(x=>x.media_id));ids=ids?ids.filter(x=>tagged.has(x)):[...tagged];
  }
  if (ids && !ids.length) return {items:[],count:0,page};
  let query=db.from('media_items').select('id,memory_id,uploader_id,kind,caption,preview_path,duration_seconds,is_group_picture,created_at,byte_size',{count:'exact'}).eq('group_id',groupId).eq('kind',kind);
  if (ids) query=query.in('id',ids);
  if (filters.collection==='together') query=query.eq('is_group_picture',true);
  if (filters.collection==='mine') query=query.eq('uploader_id',userId);
  if (filters.q?.trim()) query=query.ilike('caption',`%${filters.q.trim().slice(0,80).replace(/[%_]/g,'')}%`);
  const {data,count,error}=await query.order('created_at',{ascending:false}).range(offset,offset+23);
  return {items:data??[],count:count??0,page,error:error?.message};
}
