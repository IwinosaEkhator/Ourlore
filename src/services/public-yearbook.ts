import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
export async function getPublishedGroup() {
  const id = process.env.OURLORE_PUBLIC_GROUP_ID;
  if (!id || !/^[a-f0-9-]{36}$/i.test(id) || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const {data} = await createAdminClient().from('groups').select('id,name,description,yearbook_title,welcome_message,motto,theme_primary,theme_secondary,cover_path,cover_publish_consent,portrait_path,portrait_publish_consent,yearbook_published,public_sections,public_section_order,anniversary').eq('id',id).eq('yearbook_published',true).maybeSingle();
  return data;
}
export async function getPublishedPeople(groupId:string) {
  const admin=createAdminClient();
  const {data:members}=await admin.from('group_memberships').select('user_id').eq('group_id',groupId).eq('status','active');
  const ids=(members??[]).map(m=>m.user_id);
  if (!ids.length) return [];
  const {data}=await admin.from('profiles').select('user_id,display_name,nickname,biography,personal_quote,avatar_path,public_name_preference').in('user_id',ids).eq('yearbook_visible',true).eq('onboarding_complete',true);
  return (data??[]).map(p=>({id:p.user_id,name:p.public_name_preference==='nickname' && p.nickname?.trim()?p.nickname:p.display_name,nickname:p.nickname,biography:p.biography,quote:p.personal_quote,hasAvatar:Boolean(p.avatar_path?.startsWith(`${p.user_id}/`))}));
}

export type PublicGroup=NonNullable<Awaited<ReturnType<typeof getPublishedGroup>>>;
type PublicMemoryRow={id:string;title:string;story:string;starts_at:string|null;location_name:string|null;public_location_name_consent:boolean;category:string;cover_media_id:string|null;featured_rank:number|null;published_at:string|null};
type PublicMediaRow={id:string;memory_id:string;kind:string;caption:string;duration_seconds:number|null;is_group_picture:boolean;highlight_rank:number|null;published_at:string|null};
export function sectionVisible(group:PublicGroup|null,key:string) {
  return Boolean(group && (group.public_sections as Record<string,boolean>|null)?.[key]!==false);
}
export async function getPublicMemories(group:PublicGroup,options:{page?:number;year?:string;location?:string;featured?:boolean}={}) {
  const page=Math.min(100,Math.max(1,options.page||1));
  // Supabase's chained filter generics recurse excessively with conditional filters.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query:any=createAdminClient().from('memories').select('id,title,story,starts_at,location_name,public_location_name_consent,category,cover_media_id,featured_rank,published_at',{count:'exact'})
    .eq('group_id',group.id).eq('visibility','public').not('published_at','is',null);
  if(options.year && /^\d{4}$/.test(options.year))query=query.gte('starts_at',`${options.year}-01-01`).lt('starts_at',`${Number(options.year)+1}-01-01`);
  if(options.location)query=query.eq('public_location_name_consent',true).ilike('location_name',`%${options.location.slice(0,80).replace(/[%_(),.*]/g,'')}%`);
  const {data,count}:{data:PublicMemoryRow[]|null;count:number|null}=await (options.featured?query.not('featured_rank','is',null):query).order('featured_rank',{ascending:true,nullsFirst:false}).order('starts_at',{ascending:false,nullsFirst:false}).range((page-1)*12,page*12-1);
  const rows=data??[];
  const coverIds=rows.map(x=>x.cover_media_id).filter((x):x is string=>Boolean(x));
  const {data:approvedCovers}=coverIds.length?await createAdminClient().from('media_items').select('id,memory_id').eq('group_id',group.id).eq('visibility','public').not('public_path','is',null).in('id',coverIds):{data:[]};
  const covers=new Map((approvedCovers??[]).map(x=>[x.id,x.memory_id]));
  return {items:rows.map(x=>({...x,location_name:x.public_location_name_consent?x.location_name:null,cover_media_id:x.cover_media_id&&covers.get(x.cover_media_id)===x.id?x.cover_media_id:null})),count:count??0,page};
}
export async function getPublicMemory(group:PublicGroup,id:string) {
  if(!/^[a-f0-9-]{36}$/i.test(id))return null;
  const admin=createAdminClient();
  const {data}=await admin.from('memories').select('id,title,story,starts_at,location_name,public_location_name_consent,category,published_at,cover_media_id').eq('group_id',group.id).eq('id',id).eq('visibility','public').not('published_at','is',null).maybeSingle();
  if(!data)return null;
  const {data:cover}=data.cover_media_id?await admin.from('media_items').select('id,caption').eq('id',data.cover_media_id).eq('memory_id',id).eq('group_id',group.id).eq('kind','photo').eq('visibility','public').not('public_path','is',null).maybeSingle():{data:null};
  return {...data,location_name:data.public_location_name_consent?data.location_name:null,cover_media_id:cover?.id??null,cover_caption:cover?.caption??null};
}
export async function getPublicMedia(group:PublicGroup,options:{kind?:'photo'|'video';memoryId?:string;year?:string;location?:string;friend?:string;page?:number;groupPictures?:boolean;featured?:boolean}={}) {
  const admin=createAdminClient();const page=Math.min(100,Math.max(1,options.page||1));
  let memoryIds:string[]|null=null;
  if(options.memoryId){const memory=await getPublicMemory(group,options.memoryId);if(!memory)return {items:[],count:0,page};memoryIds=[memory.id];}
  else if(options.year||options.location){
    let albums=admin.from('memories').select('id').eq('group_id',group.id).eq('visibility','public').not('published_at','is',null);
    if(options.year&&/^\d{4}$/.test(options.year))albums=albums.gte('starts_at',`${options.year}-01-01`).lt('starts_at',`${Number(options.year)+1}-01-01`);
    if(options.location)albums=albums.eq('public_location_name_consent',true).ilike('location_name',`%${options.location.slice(0,80).replace(/[%_(),.*]/g,'')}%`);
    const {data}=await albums.limit(500);memoryIds=(data??[]).map(x=>x.id);
  }
  if(memoryIds&&!memoryIds.length)return {items:[],count:0,page};
  let mediaIds:string[]|null=null;
  if(options.friend){
    const people=await getPublishedPeople(group.id);
    if(!people.some(p=>p.id===options.friend))return {items:[],count:0,page};
    const {data:tags}=await admin.from('media_tags').select('media_id').eq('group_id',group.id).eq('user_id',options.friend).limit(500);
    mediaIds=(tags??[]).map(t=>t.media_id);
    if(!mediaIds.length)return {items:[],count:0,page};
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query:any=admin.from('media_items').select('id,memory_id,kind,caption,duration_seconds,is_group_picture,highlight_rank,published_at',{count:'exact'})
    .eq('group_id',group.id).eq('visibility','public').not('public_path','is',null);
  if(options.kind)query=query.eq('kind',options.kind);
  if(options.groupPictures)query=query.eq('is_group_picture',true).eq('kind','photo');
  if(memoryIds)query=query.in('memory_id',memoryIds);
  if(mediaIds)query=query.in('id',mediaIds);
  const {data}:{data:PublicMediaRow[]|null}=await (options.featured?query.not('highlight_rank','is',null):query).order('highlight_rank',{ascending:true,nullsFirst:false}).order('published_at',{ascending:false}).limit(500);
  const raw=data??[];
  const candidateIds=[...new Set(raw.map(x=>x.memory_id))];
  if(!candidateIds.length)return {items:[],count:0,page};
  const {data:publicAlbums}=await admin.from('memories').select('id,starts_at,location_name,public_location_name_consent').eq('group_id',group.id).eq('visibility','public').not('published_at','is',null).in('id',candidateIds);
  const albums=new Map((publicAlbums??[]).map(x=>[x.id,{...x,location_name:x.public_location_name_consent?x.location_name:null}]));
  const approved=raw.filter(x=>albums.has(x.memory_id)).map(x=>({...x,album:albums.get(x.memory_id)!}));
  const pageSize=options.memoryId?500:24;
  return {items:approved.slice((page-1)*pageSize,page*pageSize),count:approved.length,page};
}
