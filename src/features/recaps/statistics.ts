export type RecapMemory={id:string;title:string;story:string;starts_at:string|null;location_name:string|null;latitude:number|null;longitude:number|null;category:string;creator_id:string;recap_location_public:boolean;public_location_name_consent?:boolean};
export type RecapMedia={id:string;memory_id:string;kind:string;caption:string;is_group_picture:boolean;highlight_rank:number|null;uploader_id:string};
export type Attendance={memory_id:string;user_id:string};
export type Tag={media_id:string;user_id:string};
export function publicRecapMemory<T extends RecapMemory>(memory:T):T{return {...memory,location_name:memory.public_location_name_consent?memory.location_name:null,latitude:memory.public_location_name_consent&&memory.recap_location_public?memory.latitude:null,longitude:memory.public_location_name_consent&&memory.recap_location_public?memory.longitude:null};}
export function publicRecapPayload(data:ReturnType<typeof summarizeRecap>){
  const {firstHangout,lastHangout,...numbers}=data.stats;
  return {
    stats:{...numbers,firstHangout:firstHangout?{title:firstHangout.title}:null,lastHangout:lastHangout?{title:lastHangout.title}:null},
    places:data.places.map(place=>({name:place.name,count:place.count,latitude:place.latitude,longitude:place.longitude,
      memories:place.memories.map(memory=>({id:memory.id,title:memory.title}))})),
    memories:data.memories.map(memory=>({id:memory.id,title:memory.title,story:memory.story})),
    media:data.media.map(item=>({id:item.id,kind:item.kind,caption:item.caption,is_group_picture:item.is_group_picture})),
  };
}
export function summarizeRecap(memories:RecapMemory[],media:RecapMedia[],attendees:Attendance[],tags:Tag[],personId?:string){
  const taggedMemoryIds=new Set(media.filter(m=>tags.some(t=>t.media_id===m.id&&t.user_id===personId)).map(m=>m.memory_id));
  const selected=personId?memories.filter(m=>attendees.some(a=>a.memory_id===m.id&&a.user_id===personId)||m.creator_id===personId||taggedMemoryIds.has(m.id)):memories;
  const ids=new Set(selected.map(m=>m.id));const selectedMedia=media.filter(m=>ids.has(m.memory_id)&&(!personId||m.uploader_id===personId||tags.some(t=>t.media_id===m.id&&t.user_id===personId)));
  const hangouts=selected.filter(m=>m.category==='hangout');
  const places=new Map<string,{name:string;count:number;latitude:number|null;longitude:number|null;memories:{id:string;title:string}[]}>();
  for(const m of selected)if(m.location_name?.trim()){const name=m.location_name.trim(),key=name.toLocaleLowerCase();const place=places.get(key)??{name,count:0,latitude:null,longitude:null,memories:[]};place.count++;place.memories.push({id:m.id,title:m.title});if(m.recap_location_public&&m.latitude!==null&&m.longitude!==null){place.latitude=m.latitude;place.longitude=m.longitude;}places.set(key,place);}
  const months=Array.from({length:12},(_,i)=>selected.filter(m=>m.starts_at&&new Date(m.starts_at).getUTCMonth()===i).length);
  const ordered=[...hangouts].filter(m=>m.starts_at).sort((a,b)=>a.starts_at!.localeCompare(b.starts_at!));const people=new Map<string,number>();for(const a of attendees)if(ids.has(a.memory_id))people.set(a.user_id,(people.get(a.user_id)??0)+1);
  const placeList=[...places.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
  return {stats:{hangouts:hangouts.length,photos:selectedMedia.filter(m=>m.kind==='photo').length,videos:selectedMedia.filter(m=>m.kind==='video').length,places:places.size,mostVisited:placeList[0]?.name??null,mostEventfulMonth:Math.max(...months)>0?new Intl.DateTimeFormat('en',{month:'long'}).format(new Date(Date.UTC(2020,months.indexOf(Math.max(...months))))):null,firstHangout:ordered[0]??null,lastHangout:ordered.at(-1)??null,friendParticipation:people.size,memoriesContributed:selected.length},places:placeList,memories:selected,media:selectedMedia,participation:[...people].map(([id,count])=>({id,count}))};
}
