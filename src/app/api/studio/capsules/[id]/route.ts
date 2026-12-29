import { NextResponse } from 'next/server';
import { getStudioMembership } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { canOpenCapsule } from '@/lib/capsule-access';
export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await getStudioMembership();const {id}=await params;
 if(!session)return new NextResponse(null,{status:401});
 if(!/^[0-9a-f-]{36}$/i.test(id))return new NextResponse(null,{status:404});
 const admin=createAdminClient();
 const {data:c}=await admin.from('time_capsules').select('id,kind,creator_id,opens_at,status').eq('id',id).eq('group_id',session.membership.group_id).maybeSingle();
 if(!c||c.status!=='sealed'||new Date(c.opens_at).getTime()>Date.now())return new NextResponse(null,{status:404});
 const {data:recipient}=c.kind==='friends'?await admin.from('capsule_recipients').select('user_id').eq('capsule_id',id).eq('group_id',session.membership.group_id).eq('user_id',session.user.id).maybeSingle():{data:null};
 if(!canOpenCapsule({status:c.status,opensAt:c.opens_at,now:Date.now(),kind:c.kind,creatorId:c.creator_id,viewerId:session.user.id,recipient:Boolean(recipient),activeMember:true}))return new NextResponse(null,{status:404});
 const {data:content}=await admin.from('capsule_contents').select('body').eq('capsule_id',id).maybeSingle();
 return NextResponse.json({body:content?.body??''},{headers:{'Cache-Control':'private, no-store'}});
}
