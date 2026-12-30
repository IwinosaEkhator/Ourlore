import { NextResponse } from 'next/server';
import { getStudioMembership } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic='force-dynamic';
export const runtime='nodejs';

export async function GET() {
  const session=await getStudioMembership();
  if(!session)return new NextResponse(null,{status:401});
  if(session.membership.role!=='owner')return new NextResponse(null,{status:403});
  const groupId=session.membership.group_id;
  const admin=createAdminClient();
  const {data:group,error:groupError}=await admin.from('groups')
    .select('id,name,description,motto,anniversary,yearbook_title,created_at')
    .eq('id',groupId).single();
  if(groupError||!group)return new NextResponse(null,{status:503});

  const columns={
    memories:'id,group_id,creator_id,title,story,starts_at,location_name,latitude,longitude,category,visibility,published_at,cover_media_id,created_at',
    media_items:'id,group_id,memory_id,uploader_id,kind,caption,mime_type,byte_size,preview_bytes,duration_seconds,original_path,preview_path,visibility,published_at,created_at',
    memory_attendees:'group_id,memory_id,user_id',
    media_tags:'group_id,media_id,user_id',
    friendship_journal:'id,group_id,author_id,year,category,title,body,created_at',
    bucket_plans:'id,group_id,creator_id,title,description,target_date,completed_at,memory_id,created_at',
    friendship_milestones:'id,group_id,creator_id,subject_id,title,occurs_on,kind,created_at',
    group_soundtrack:'id,group_id,creator_id,title,artist,description,memory_id,listening_url,created_at',
  } as const;

  async function pageAll(table:'memories'|'media_items'|'memory_attendees'|'media_tags'|'friendship_journal'|'bucket_plans'|'friendship_milestones'|'group_soundtrack') {
    const rows:unknown[]=[];
    for(let offset=0;;offset+=500){
      let query=admin.from(table).select(columns[table]).eq('group_id',groupId);
      query=table==='memory_attendees'?query.order('memory_id').order('user_id')
        :table==='media_tags'?query.order('media_id').order('user_id'):query.order('id');
      const {data,error}=await query.range(offset,offset+499);
      if(error)throw error;
      rows.push(...(data??[]));
      if((data??[]).length<500)return rows;
      if(offset>=10000)throw Error('Export too large for one request.');
    }
  }
  try {
    const [memories,media,attendees,tags,journal,plans,milestones,soundtrack]=await Promise.all([
      pageAll('memories'),pageAll('media_items'),pageAll('memory_attendees'),pageAll('media_tags'),
      pageAll('friendship_journal'),pageAll('bucket_plans'),pageAll('friendship_milestones'),pageAll('group_soundtrack'),
    ]);
    const payload={schema:'ourlore-archive-metadata-v1',exported_at:new Date().toISOString(),group,
      memories,media,attendees,tags,journal,plans,milestones,soundtrack};
    return new NextResponse(JSON.stringify(payload),{headers:{
      'Content-Type':'application/json; charset=utf-8',
      'Content-Disposition':`attachment; filename="ourlore-metadata-${groupId}.json"`,
      'Cache-Control':'private, no-store',
      'X-Content-Type-Options':'nosniff',
    }});
  } catch {
    return NextResponse.json({error:'Archive export unavailable. Try again later.'},{status:503,headers:{'Cache-Control':'private, no-store'}});
  }
}
