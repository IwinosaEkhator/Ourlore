'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { removeOrQueue } from '@/services/media-cleanup';
const uuid=z.string().uuid();
export async function saveMediaDetails(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const id=uuid.safeParse(form.get('id'));
  const caption=z.string().trim().max(500).safeParse(form.get('caption'));
  if (!id.success || !caption.success) redirect('/studio/photos?error=Check%20the%20photo%20details');
  const db=await createSupabaseServerClient();
  const {data:item}=await db.from('media_items').select('memory_id,kind').eq('id',id.data).eq('group_id',membership.group_id).eq('uploader_id',user.id).maybeSingle();
  if (!item) redirect('/studio/photos?error=Only%20the%20uploader%20can%20edit%20this%20media');
  const groupPicture=item.kind==='photo' && form.get('group_picture')==='on';
  const {error}=await createAdminClient().from('media_items').update({caption:caption.data,is_group_picture:groupPicture}).eq('id',id.data).eq('group_id',membership.group_id).eq('uploader_id',user.id);
  if (error) redirect(`/studio/memories/${item.memory_id}?error=Unable%20to%20save%20media`);
  const tags=[...new Set(form.getAll('tags').filter((x):x is string=>typeof x==='string' && uuid.safeParse(x).success))].slice(0,100);
  const {data:members}=tags.length?await db.from('group_memberships').select('user_id').eq('group_id',membership.group_id).eq('status','active').in('user_id',tags):{data:[]};
  if (members?.length===tags.length) {
    const {data:old}=await db.from('media_tags').select('user_id').eq('media_id',id.data).eq('group_id',membership.group_id);
    const prior=(old??[]).map(x=>x.user_id);
    const add=tags.filter(x=>!prior.includes(x));
    const remove=prior.filter(x=>!tags.includes(x));
    if (add.length) {
      await db.from('media_tags').insert(add.map(user_id=>({group_id:membership.group_id,media_id:id.data,user_id})));
      const admin=createAdminClient();
      for(const target of add.filter(x=>x!==user.id)){
        const {data:pref}=await admin.from('notification_preferences').select('enabled').eq('group_id',membership.group_id).eq('user_id',target).eq('kind','tag').maybeSingle();
        if(pref?.enabled!==false)await admin.from('studio_notifications').insert({group_id:membership.group_id,user_id:target,actor_id:user.id,kind:'tag',body:'You were tagged in a memory.',target_path:`/studio/memories/${item.memory_id}`});
      }
    }
    if (remove.length) await db.from('media_tags').delete().eq('media_id',id.data).eq('group_id',membership.group_id).in('user_id',remove);
  }
  revalidatePath(`/studio/memories/${item.memory_id}`);
  redirect(`/studio/memories/${item.memory_id}?notice=Media%20updated`);
}
export async function setCover(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const id=uuid.safeParse(form.get('id'));
  const memory=uuid.safeParse(form.get('memory_id'));
  if (!id.success || !memory.success) redirect('/studio/memories?error=Album%20unavailable');
  const db=await createSupabaseServerClient();
  const {data:media}=await db.from('media_items').select('id').eq('id',id.data).eq('memory_id',memory.data).eq('group_id',membership.group_id).eq('kind','photo').maybeSingle();
  if (!media) redirect(`/studio/memories/${memory.data}?error=Choose%20a%20photo%20from%20this%20album`);
  const {data,error}=await db.from('memories').update({cover_media_id:id.data}).eq('id',memory.data).eq('group_id',membership.group_id).eq('creator_id',user.id).select('id').maybeSingle();
  if (error || !data) redirect(`/studio/memories/${memory.data}?error=Only%20the%20album%20creator%20can%20set%20its%20cover`);
  revalidatePath('/studio/memories');
  redirect(`/studio/memories/${memory.data}?notice=Cover%20updated`);
}
export async function toggleFavorite(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const id=uuid.safeParse(form.get('id'));
  if (!id.success) redirect('/studio/photos?error=Photo%20unavailable');
  const db=await createSupabaseServerClient();
  const {data:item}=await db.from('media_items').select('memory_id').eq('id',id.data).eq('group_id',membership.group_id).maybeSingle();
  if (!item) redirect('/studio/photos?error=Media%20unavailable');
  const {data:existing}=await db.from('favorite_media').select('media_id').eq('media_id',id.data).eq('user_id',user.id).maybeSingle();
  if (existing) await db.from('favorite_media').delete().eq('media_id',id.data).eq('user_id',user.id);
  else await db.from('favorite_media').insert({media_id:id.data,user_id:user.id,group_id:membership.group_id});
  revalidatePath(`/studio/memories/${item.memory_id}`);
  redirect(`/studio/memories/${item.memory_id}?notice=${existing?'Removed%20from':'Added%20to'}%20favorites`);
}
export async function deleteMedia(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  if(form.get('confirmation')!=='DELETE')redirect('/studio/photos?error=Type%20DELETE%20to%20confirm');
  const id=uuid.safeParse(form.get('id'));
  if (!id.success) redirect('/studio/photos?error=Media%20unavailable');
  const db=await createSupabaseServerClient();
  const {data:item}=await db.from('media_items').select('memory_id,original_path,preview_path,public_path').eq('id',id.data).eq('group_id',membership.group_id).eq('uploader_id',user.id).maybeSingle();
  if (!item) redirect('/studio/photos?error=Only%20the%20uploader%20can%20remove%20this%20media');
  const {data,error}=await createAdminClient().from('media_items').delete().eq('id',id.data).eq('group_id',membership.group_id).eq('uploader_id',user.id).select('id').maybeSingle();
  if (error || !data) redirect(`/studio/memories/${item.memory_id}?error=Unable%20to%20remove%20media`);
  const prefix=`${membership.group_id}/${item.memory_id}/${id.data}/`;
  await removeOrQueue([
    ...(item.original_path.startsWith(prefix)?[{bucket:'memory-originals' as const,path:item.original_path}]:[]),
    ...(item.preview_path?.startsWith(prefix)?[{bucket:'memory-previews' as const,path:item.preview_path}]:[]),
    ...(item.public_path?.startsWith(prefix)?[{bucket:'yearbook-copies' as const,path:item.public_path}]:[]),
  ]);
  revalidatePath(`/studio/memories/${item.memory_id}`);
  revalidatePath('/studio/photos');
  revalidatePath('/studio/videos');
  redirect(`/studio/memories/${item.memory_id}?notice=Media%20removed`);
}
