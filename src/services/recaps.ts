import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublishedPeople } from '@/services/public-yearbook';
import { summarizeRecap,publicRecapMemory } from '@/features/recaps/statistics';
import type { RecapMemory as Memory,RecapMedia as Media,Attendance,Tag } from '@/features/recaps/statistics';

export const chapterKeys=['intro','numbers','places','moments','favorites','camera','people','videos','outro'] as const;
export type ChapterKey=typeof chapterKeys[number];
export type Chapter={key:ChapterKey;title:string;description:string;hidden:boolean};
export const defaultChapters:Chapter[]=chapterKeys.map((key,i)=>({key,title:['This was our year','Our year in numbers','The places we went','The moments we shared','Our favourite photographs','The camera roll','The people who made it special','Our year in videos','Until next year'][i],description:'',hidden:false}));

async function allRows<T>(query:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:unknown}>) {
  const rows:T[]=[];
  for(let offset=0;;offset+=500){const {data,error}=await query(offset,offset+499);if(error)throw Error('Could not load recap records.');rows.push(...(data??[]));if((data??[]).length<500)break;}
  return rows;
}
export async function loadRecap(groupId:string,year:number,publicOnly:boolean,personId?:string){
  const db=createAdminClient();const start=`${year}-01-01`,end=`${year+1}-01-01`;
  const rawMemories=await allRows<Memory>((from,to)=>{let q=db.from('memories').select('id,title,story,starts_at,location_name,latitude,longitude,category,creator_id,recap_location_public,public_location_name_consent').eq('group_id',groupId).gte('starts_at',start).lt('starts_at',end);if(publicOnly)q=q.eq('visibility','public').not('published_at','is',null);return q.order('id').range(from,to);});
  const memories=publicOnly?rawMemories.map(publicRecapMemory):rawMemories;
  const ids=memories.map(m=>m.id);if(!ids.length)return summarizeRecap([],[],[],[],personId);
  const media:Media[]=[],attendees:Attendance[]=[],tags:Tag[]=[];
  for(let i=0;i<ids.length;i+=100){const chunk=ids.slice(i,i+100);
    media.push(...await allRows<Media>((from,to)=>{let q=db.from('media_items').select('id,memory_id,kind,caption,is_group_picture,highlight_rank,uploader_id').eq('group_id',groupId).in('memory_id',chunk);if(publicOnly)q=q.eq('visibility','public').not('published_at','is',null).not('public_path','is',null);return q.order('id').range(from,to);}));
    attendees.push(...await allRows<Attendance>((from,to)=>db.from('memory_attendees').select('memory_id,user_id').eq('group_id',groupId).in('memory_id',chunk).order('memory_id').order('user_id').range(from,to)));
  }
  for(let i=0;i<media.length;i+=100)tags.push(...await allRows<Tag>((from,to)=>db.from('media_tags').select('media_id,user_id').eq('group_id',groupId).in('media_id',media.slice(i,i+100).map(m=>m.id)).order('media_id').order('user_id').range(from,to)));
  if(publicOnly){const visible=new Set((await getPublishedPeople(groupId)).map(p=>p.id));return summarizeRecap(memories,media,attendees.filter(a=>visible.has(a.user_id)),tags.filter(t=>visible.has(t.user_id)),personId);}
  return summarizeRecap(memories,media,attendees,tags,personId);
}
export function safeChapters(value:unknown):Chapter[]{
  if(!Array.isArray(value))return defaultChapters;
  const byKey=new Map(value.filter((x):x is Chapter=>typeof x==='object'&&x!==null&&chapterKeys.includes(x.key)).map(x=>[x.key,x]));
  return [...byKey.values(),...defaultChapters.filter(x=>!byKey.has(x.key))].map(x=>({key:x.key,title:String(x.title||defaultChapters.find(c=>c.key===x.key)?.title).slice(0,100),description:String(x.description??'').slice(0,500),hidden:Boolean(x.hidden)}));
}
