'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireOwner,requireStudioMembership } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { chapterKeys,defaultChapters,loadRecap } from '@/services/recaps';

const validYear=(value:FormDataEntryValue|null)=>{const year=Number(value);return Number.isInteger(year)&&year>=1900&&year<=2200?year:null;};
const route=(year:number)=>`/studio/recaps/${year}`;
export async function generateRecap(form:FormData){
  const {membership}=await requireStudioMembership();const year=validYear(form.get('year'));if(!year)redirect('/studio/recaps?error=Invalid+year');
  const data=await loadRecap(membership.group_id,year,false);
  if(!data.memories.length)redirect('/studio/recaps?error=No+dated+memories+in+that+year');
  const db=createAdminClient();const {data:existing}=await db.from('yearly_recaps').select('id').eq('group_id',membership.group_id).eq('year',year).is('person_id',null).maybeSingle();
  if(!existing){const {error}=await db.from('yearly_recaps').insert({group_id:membership.group_id,year,chapters:defaultChapters});if(error)redirect('/studio/recaps?error=Could+not+create+recap');}
  revalidatePath('/studio/recaps');redirect(route(year));
}
export async function saveRecap(form:FormData){
  const {membership}=await requireOwner();const year=validYear(form.get('year'));if(!year)redirect('/studio/recaps');
  const db=createAdminClient();const {data:recap}=await db.from('yearly_recaps').select('id').eq('group_id',membership.group_id).eq('year',year).is('person_id',null).maybeSingle();if(!recap)redirect('/studio/recaps');
  const chapters=chapterKeys.map((key,index)=>({key,title:String(form.get(`title_${key}`)||defaultChapters[index].title).trim().slice(0,100),description:String(form.get(`description_${key}`)||'').trim().slice(0,500),hidden:form.get(`hidden_${key}`)==='on',rank:Math.max(1,Math.min(9,Number(form.get(`rank_${key}`))||index+1))})).sort((a,b)=>a.rank-b.rank).map(chapter=>({key:chapter.key,title:chapter.title,description:chapter.description,hidden:chapter.hidden}));
  const requested=[...new Set(form.getAll('featured').filter((x):x is string=>typeof x==='string'&&/^[a-f\d-]{36}$/i.test(x)))].slice(0,24);
  const data=await loadRecap(membership.group_id,year,false);const valid=new Set(data.media.map(x=>x.id));const featured_media_ids=requested.filter(id=>valid.has(id));
  const requestedCover=String(form.get('cover')||'');const cover_media_id=valid.has(requestedCover)?requestedCover:null;
  const {error}=await db.from('yearly_recaps').update({chapters,featured_media_ids,cover_media_id,updated_at:new Date().toISOString()}).eq('id',recap.id).eq('group_id',membership.group_id);
  if(error)redirect(`${route(year)}?error=Could+not+save`);revalidatePath(route(year));redirect(`${route(year)}?notice=Draft+saved`);
}
export async function setRecapPublication(form:FormData){
  const {membership}=await requireOwner();const year=validYear(form.get('year'));if(!year)redirect('/studio/recaps');
  const publish=form.get('publish')==='true';const db=createAdminClient();
  const {data:recap}=await db.from('yearly_recaps').select('id').eq('group_id',membership.group_id).eq('year',year).is('person_id',null).maybeSingle();if(!recap)redirect('/studio/recaps');
  if(publish){const {data:group}=await db.from('groups').select('yearbook_published').eq('id',membership.group_id).single();if(!group?.yearbook_published)redirect(`${route(year)}?error=Open+the+public+yearbook+first`);const approved=await loadRecap(membership.group_id,year,true);if(!approved.memories.length)redirect(`${route(year)}?error=Publish+an+album+first`);}
  const {error}=await db.from('yearly_recaps').update({published_at:publish?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq('id',recap.id).eq('group_id',membership.group_id);
  if(error)redirect(`${route(year)}?error=Publication+failed`);revalidatePath(`/recaps/${year}`);revalidatePath('/recaps');redirect(`${route(year)}?notice=${publish?'Published':'Unpublished'}`);
}
export async function setRecapAudioConsent(form:FormData){
  const {membership}=await requireOwner();const year=validYear(form.get('year'));if(!year)redirect('/studio/recaps');
  const consent=form.get('consent')==='true';const db=createAdminClient();
  const {data:recap}=await db.from('yearly_recaps').select('id,audio_path,audio_rights_attested_at').eq('group_id',membership.group_id).eq('year',year).is('person_id',null).maybeSingle();
  if(!recap?.audio_path||!recap.audio_rights_attested_at)redirect(`${route(year)}?error=Upload+audio+first`);
  const {error}=await db.from('yearly_recaps').update({audio_publish_consent:consent,updated_at:new Date().toISOString()}).eq('id',recap.id).eq('group_id',membership.group_id).eq('audio_path',recap.audio_path);
  if(error)redirect(`${route(year)}?error=Could+not+update+audio`);revalidatePath(route(year));redirect(`${route(year)}?notice=${consent?'Audio+approved':'Audio+hidden'}`);
}
