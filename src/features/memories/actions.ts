'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { removeOrQueue } from '@/services/media-cleanup';
import { createAdminClient } from '@/lib/supabase/admin';
import { memorySchema,parseAttendees,uuid } from './schema';

function fields(form:FormData) {
  return memorySchema.safeParse(Object.fromEntries(['title','story','starts_at','location_name','latitude','longitude','category'].map(k=>[k,form.get(k)])));
}
function values(data:ReturnType<typeof memorySchema.parse>) {
  return {...data,starts_at:data.starts_at?new Date(`${data.starts_at}:00+01:00`).toISOString():null,
    latitude:data.latitude===''?null:data.latitude,longitude:data.longitude===''?null:data.longitude,
    location_name:data.location_name||null};
}
async function validAttendees(groupId:string, ids:string[]) {
  if (!ids.length) return true;
  const db=await createSupabaseServerClient();
  const {data,error}=await db.from('group_memberships').select('user_id').eq('group_id',groupId).eq('status','active').in('user_id',ids);
  return !error && data?.length===ids.length;
}
export async function createMemory(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const parsed=fields(form);
  if (!parsed.success) redirect('/studio/memories/new?error=Check%20the%20album%20fields');
  const attendees=parseAttendees(form.getAll('attendees'));
  if (!await validAttendees(membership.group_id,attendees)) redirect('/studio/memories/new?error=Choose%20active%20friends%20only');
  const db=await createSupabaseServerClient();
  const {data,error}=await db.from('memories').insert({...values(parsed.data),recap_location_public:form.get('recap_location_public')==='on',public_location_name_consent:form.get('public_location_name_consent')==='on',group_id:membership.group_id,creator_id:user.id}).select('id').single();
  if (error || !data) redirect('/studio/memories/new?error=Unable%20to%20create%20album');
  if (attendees.length) {
    const inserted=await db.from('memory_attendees').insert(attendees.map(id=>({group_id:membership.group_id,memory_id:data.id,user_id:id})));
    if (inserted.error) {
      await createAdminClient().from('memories').delete().eq('id',data.id).eq('group_id',membership.group_id).eq('creator_id',user.id);
      redirect('/studio/memories/new?error=Unable%20to%20tag%20friends');
    }
  }
  revalidatePath('/studio/memories');
  redirect(`/studio/memories/${data.id}?notice=Album%20created`);
}
export async function updateMemory(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const id=uuid.safeParse(form.get('id'));
  if (!id.success) redirect('/studio/memories?error=Album%20unavailable');
  const target=`/studio/memories/${id.data}`;
  const parsed=fields(form);
  if (!parsed.success) redirect(`${target}/edit?error=Check%20the%20album%20fields`);
  const attendees=parseAttendees(form.getAll('attendees'));
  if (!await validAttendees(membership.group_id,attendees)) redirect(`${target}/edit?error=Choose%20active%20friends%20only`);
  const db=await createSupabaseServerClient();
  const {data,error}=await db.from('memories').update({...values(parsed.data),recap_location_public:form.get('recap_location_public')==='on',public_location_name_consent:form.get('public_location_name_consent')==='on',updated_at:new Date().toISOString()}).eq('id',id.data).eq('group_id',membership.group_id).eq('creator_id',user.id).select('id').maybeSingle();
  if (error || !data) redirect(`${target}/edit?error=Unable%20to%20save%20album`);
  const {data:old}=await db.from('memory_attendees').select('user_id').eq('group_id',membership.group_id).eq('memory_id',id.data);
  const prior=(old??[]).map(x=>x.user_id);
  const add=attendees.filter(x=>!prior.includes(x));
  const remove=prior.filter(x=>!attendees.includes(x));
  if (add.length) await db.from('memory_attendees').insert(add.map(user_id=>({group_id:membership.group_id,memory_id:id.data,user_id})));
  if (remove.length) await db.from('memory_attendees').delete().eq('group_id',membership.group_id).eq('memory_id',id.data).in('user_id',remove);
  revalidatePath(target);
  revalidatePath('/studio/memories');
  redirect(`${target}?notice=Album%20updated`);
}
export async function deleteMemory(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const id=uuid.safeParse(form.get('id'));
  if (!id.success) redirect('/studio/memories?error=Album%20unavailable');
  const db=await createSupabaseServerClient();
  const {data:album}=await db.from('memories').select('id,title').eq('id',id.data).eq('group_id',membership.group_id).eq('creator_id',user.id).maybeSingle();
  if (!album) redirect('/studio/memories?error=Only%20the%20creator%20can%20delete%20this%20album');
  if(form.get('confirmation')!==album.title)redirect(`/studio/memories/${id.data}?error=Type%20the%20album%20title%20to%20confirm%20deletion`);
  const {data:media}=await db.from('media_items').select('original_path,preview_path,public_path').eq('group_id',membership.group_id).eq('memory_id',id.data);
  const originals=(media??[]).map(m=>m.original_path).filter(p=>p.startsWith(`${membership.group_id}/${id.data}/`));
  const previews=(media??[]).map(m=>m.preview_path).filter((p):p is string=>Boolean(p?.startsWith(`${membership.group_id}/${id.data}/`)));
  const publicCopies=(media??[]).map(m=>m.public_path).filter((p):p is string=>Boolean(p?.startsWith(`${membership.group_id}/${id.data}/`)));
  const {data,error}=await createAdminClient().from('memories').delete().eq('id',id.data).eq('group_id',membership.group_id).eq('creator_id',user.id).select('id').maybeSingle();
  if (error || !data) redirect(`/studio/memories/${id.data}?error=Unable%20to%20delete%20album`);
  await removeOrQueue([...originals.map(path=>({bucket:'memory-originals' as const,path})),...previews.map(path=>({bucket:'memory-previews' as const,path})),...publicCopies.map(path=>({bucket:'yearbook-copies' as const,path}))]);
  revalidatePath('/studio/memories');
  redirect('/studio/memories?notice=Album%20deleted');
}
