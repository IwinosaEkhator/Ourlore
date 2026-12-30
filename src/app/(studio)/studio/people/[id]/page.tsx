import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {membership}=await requireStudioMembership();const {id}=await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const db=await createSupabaseServerClient();
  const {data:member}=await db.from('group_memberships').select('role').eq('group_id',membership.group_id).eq('user_id',id).eq('status','active').maybeSingle();
  if (!member) notFound();
  const {data:p}=await db.from('studio_profiles').select('display_name,nickname,biography,favourite_memory,personal_quote,avatar_path,cover_path').eq('user_id',id).maybeSingle();
  if (!p) notFound();
  const [{data:attended},{data:tags},{data:uploaded},{data:created}]=await Promise.all([
    db.from('memory_attendees').select('memory_id').eq('group_id',membership.group_id).eq('user_id',id).limit(100),
    db.from('media_tags').select('media_id').eq('group_id',membership.group_id).eq('user_id',id).limit(100),
    db.from('media_items').select('id,memory_id,kind,caption,is_group_picture').eq('group_id',membership.group_id).eq('uploader_id',id).order('created_at',{ascending:false}).limit(100),
    db.from('memories').select('id,title').eq('group_id',membership.group_id).eq('creator_id',id).order('created_at',{ascending:false}).limit(100),
  ]);
  const attendedIds=(attended??[]).map(x=>x.memory_id);
  const {data:hangouts}=attendedIds.length?await db.from('memories').select('id,title').eq('group_id',membership.group_id).in('id',attendedIds).limit(100):{data:[]};
  const taggedIds=(tags??[]).map(x=>x.media_id);
  const {data:tagged}=taggedIds.length?await db.from('media_items').select('id,kind,caption,is_group_picture,memory_id').eq('group_id',membership.group_id).in('id',taggedIds).limit(100):{data:[]};
  const photos=(tagged??[]).filter(x=>x.kind==='photo');const videos=(tagged??[]).filter(x=>x.kind==='video');
  const groupPictures=(tagged??[]).filter(x=>x.kind==='photo'&&x.is_group_picture);
  return <main className="max-w-4xl pb-20"><div className="paper-card overflow-hidden">{p.cover_path && <img className="h-52 w-full object-cover" src={`/studio/media/profile/${id}/cover`} alt=""/>}<div className="p-6 sm:p-9">{p.avatar_path && <img className="size-24 rounded-full object-cover" src={`/studio/media/profile/${id}/avatar`} alt=""/>}<p className="eyebrow mt-6">{member.role}</p><h1 className="mt-3 text-5xl leading-tight">{p.display_name}</h1>{p.nickname&&<p className="muted mt-2 font-sans text-sm">{p.nickname}</p>}{p.biography&&<p className="mt-7 max-w-2xl leading-relaxed">{p.biography}</p>}{p.favourite_memory && <section className="mt-9"><h2 className="text-2xl">Favourite memory</h2><p className="mt-3 leading-relaxed">{p.favourite_memory}</p></section>}{p.personal_quote && <blockquote className="mt-9 border-l-2 border-[var(--accent)] pl-5 italic leading-relaxed">&ldquo;{p.personal_quote}&rdquo;</blockquote>}</div></div>
    <div className="mt-8 grid gap-5 sm:grid-cols-2">{[
      {title:'Tagged photographs',items:photos,type:'media'},
      {title:'Tagged videos',items:videos,type:'media'},
      {title:'Hangouts attended',items:hangouts??[],type:'memory'},
      {title:'Memories created',items:created??[],type:'memory'},
      {title:'Media contributed',items:uploaded??[],type:'media'},
      {title:'Shared group photographs',items:groupPictures,type:'media'},
    ].map(section=><section className="paper-card p-6" key={section.title}><h2 className="text-2xl">{section.title}</h2><p className="muted mt-1 font-sans text-sm">{section.items.length} {section.items.length===1?'moment':'moments'}</p>{section.items.length?<div className="mt-4 grid grid-cols-2 gap-3">{section.items.slice(0,6).map(item=><Link key={item.id} href={`/studio/memories/${'memory_id' in item?item.memory_id:item.id}`} className="font-sans text-sm underline">{'kind' in item?<><img src={`/api/studio/media/${item.id}?variant=preview`} alt="" className="mb-1 h-24 w-full rounded object-cover"/>{item.caption||item.kind}</>:item.title}</Link>)}</div>:<p className="muted mt-4 font-sans text-sm">Nothing here yet.</p>}</section>)}</div></main>;
}
