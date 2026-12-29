'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireOwner,requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createPublicCopy } from '@/services/publication-copy';
import { removeOrQueue } from '@/services/media-cleanup';
import { mayPublishAlbum,mayPublishMedia } from '@/lib/publication-access';

const uuid=z.string().uuid();
const states=z.enum(['private','draft','public']);
const destination='/studio/publishing';
function refresh(){revalidatePath(destination);revalidatePath('/');revalidatePath('/memories');revalidatePath('/photos');revalidatePath('/videos');revalidatePath('/people');}
function go(message:string,error=false):never {redirect(`${destination}?${error?'error':'notice'}=${encodeURIComponent(message)}`);}

export async function publishMemories(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const state=states.safeParse(form.get('visibility'));
  const ids=[...new Set(form.getAll('ids').filter((x):x is string=>typeof x==='string'&&uuid.safeParse(x).success))].slice(0,50);
  if(!state.success||!ids.length)go('Choose memories and a visibility state.',true);
  const db=await createSupabaseServerClient();const admin=createAdminClient();
  const {data:owned,error:lookupError}=await db.from('memories').select('id,visibility,creator_id,group_id').eq('group_id',membership.group_id).in('id',ids);
  if(lookupError||owned?.length!==ids.length||!owned.every(x=>mayPublishAlbum(user.id,x.creator_id,membership.group_id,x.group_id)))go('You can only publish albums you created.',true);
  const stamp=new Date().toISOString();
  const {data:changed,error}=await admin.from('memories').update({visibility:state.data,published_at:state.data==='public'?stamp:null,featured_rank:state.data==='public'?undefined:null})
    .eq('group_id',membership.group_id).eq('creator_id',user.id).in('id',ids).select('id');
  if(error||changed?.length!==ids.length)go('Could not update all albums.',true);
  await admin.from('publication_events').insert(ids.filter(id=>owned?.find(x=>x.id===id)?.visibility!==state.data).map(target_id=>({group_id:membership.group_id,actor_id:user.id,target_type:'memory',target_id,action:state.data==='public'?'published':state.data==='draft'?'drafted':'unpublished'})));
  refresh();go(`${ids.length} ${ids.length===1?'album':'albums'} updated.`);
}

export async function publishMedia(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const id=uuid.safeParse(form.get('id'));const state=states.safeParse(form.get('visibility'));
  if(!id.success||!state.success)go('Media or visibility unavailable.',true);
  try {await changeMedia(user.id,membership.group_id,id.data,state.data);}catch(error){go(error instanceof Error?error.message:'Media publication failed.',true);}
  refresh();go('Media visibility updated.');
}

export async function publishMediaBulk(form:FormData) {
  const {user,membership}=await requireStudioMembership();
  const ids=[...new Set(form.getAll('media_ids').filter((x):x is string=>typeof x==='string'&&uuid.safeParse(x).success))].slice(0,8);
  const state=states.safeParse(form.get('visibility'));
  if(!ids.length||!state.success)go('Choose up to eight files and a visibility state.',true);
  let done=0;
  for(const id of ids){try{await changeMedia(user.id,membership.group_id,id,state.data);done++;}catch{break;}}
  refresh();go(done===ids.length?`${done} media files updated.`:`${done} files updated; the next file failed. Review its format and retry.`,done!==ids.length);
}

async function changeMedia(userId:string,groupId:string,id:string,state:'private'|'draft'|'public') {
  const db=await createSupabaseServerClient();const admin=createAdminClient();
  const {data:item}=await db.from('media_items').select('id,group_id,memory_id,uploader_id,kind,original_path,preview_path,public_path,visibility').eq('id',id).eq('group_id',groupId).eq('uploader_id',userId).maybeSingle();
  if(!item||!mayPublishMedia(userId,item.uploader_id,groupId,item.group_id))throw Error('Only the uploader can publish this file.');
  if(item.visibility===state)return;
  let publicPath=item.public_path;
  if(state==='public')publicPath=await createPublicCopy(item);
  const {data:changed,error}=await admin.from('media_items').update({visibility:state,published_at:state==='public'?new Date().toISOString():null,public_path:state==='public'?publicPath:null,highlight_rank:state==='public'?undefined:null})
    .eq('id',id).eq('group_id',groupId).eq('uploader_id',userId).select('id').maybeSingle();
  if(error||!changed){if(state==='public'&&publicPath)await removeOrQueue([{bucket:'yearbook-copies',path:publicPath}]);throw Error('Media publication failed.');}
  if(item.public_path&&item.public_path!==publicPath)await removeOrQueue([{bucket:'yearbook-copies',path:item.public_path}]);
  if(state!=='public'&&item.public_path)await removeOrQueue([{bucket:'yearbook-copies',path:item.public_path}]);
  await admin.from('publication_events').insert({group_id:groupId,actor_id:userId,target_type:'media',target_id:id,action:state==='public'?'published':state==='draft'?'drafted':'unpublished'});
}

export async function configureYearbook(form:FormData) {
  const {user,membership}=await requireOwner();const db=await createSupabaseServerClient();
  const sections=['memories','photos','videos','people','places','recap'];
  const order=[...sections].sort((a,b)=>Number(form.get(`rank_${a}`)||99)-Number(form.get(`rank_${b}`)||99));
  const public_sections=Object.fromEntries(sections.map(x=>[x,form.get(`section_${x}`)==='on']));
  const welcome=z.string().trim().max(1000).safeParse(form.get('welcome_message'));
  if(!welcome.success)go('Welcome message is too long.',true);
  const {error}=await db.from('groups').update({public_sections,public_section_order:order,welcome_message:welcome.data,cover_publish_consent:form.get('cover_publish_consent')==='on',yearbook_published:form.get('yearbook_published')==='on'}).eq('id',membership.group_id);
  if(error)go('Unable to save yearbook settings.',true);
  await createAdminClient().from('publication_events').insert({group_id:membership.group_id,actor_id:user.id,target_type:'yearbook',target_id:membership.group_id,action:'configured'});
  refresh();go('Yearbook settings saved.');
}

export async function curateContent(form:FormData) {
  const {user,membership}=await requireOwner();
  const type=form.get('type');const id=uuid.safeParse(form.get('id'));
  const rank=z.coerce.number().int().min(0).max(100).safeParse(form.get('rank'));
  if(!id.success||!rank.success||!['memory','media'].includes(String(type)))go('Choose a valid highlight.',true);
  const table=type==='memory'?'memories':'media_items';const column=type==='memory'?'featured_rank':'highlight_rank';
  const {data,error}=await createAdminClient().from(table).update({[column]:rank.data||null}).eq('id',id.data).eq('group_id',membership.group_id).eq('visibility','public').select('id').maybeSingle();
  if(error||!data)go('Publish the item before featuring it.',true);
  await createAdminClient().from('publication_events').insert({group_id:membership.group_id,actor_id:user.id,target_type:type,target_id:id.data,action:'featured'});
  refresh();go('Highlight updated.');
}
