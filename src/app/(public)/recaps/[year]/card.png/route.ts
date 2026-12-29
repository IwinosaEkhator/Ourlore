import sharp from 'sharp';
import { getPublishedGroup,sectionVisible } from '@/services/public-yearbook';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadRecap } from '@/services/recaps';
export const dynamic='force-dynamic';
export const maxDuration=60;
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
export async function GET(request:Request,{params}:{params:Promise<{year:string}>}){
  const {year:raw}=await params;const year=Number(raw),group=await getPublishedGroup();
  if(!/^\d{4}$/.test(raw)||year<1900||year>2200||!group||!sectionVisible(group,'recap'))return new Response(null,{status:404});
  const db=createAdminClient();const {data:recap}=await db.from('yearly_recaps').select('cover_media_id,featured_media_ids').eq('group_id',group.id).eq('year',year).is('person_id',null).not('published_at','is',null).maybeSingle();if(!recap)return new Response(null,{status:404});
  const data=await loadRecap(group.id,year,true);if(!data.memories.length)return new Response(null,{status:404});
  const photos=sectionVisible(group,'photos')?data.media.filter(m=>m.kind==='photo'):[];const preferred=[recap.cover_media_id,...(recap.featured_media_ids??[])].filter(Boolean);
  const photo=photos.find(m=>preferred.includes(m.id))??photos.find(m=>m.is_group_picture)??photos[0];
  let photograph:Buffer|null=null;
  if(photo){const [{data:item},{data:album}]=await Promise.all([db.from('media_items').select('public_path').eq('group_id',group.id).eq('id',photo.id).eq('visibility','public').not('published_at','is',null).maybeSingle(),db.from('memories').select('id').eq('group_id',group.id).eq('id',photo.memory_id).eq('visibility','public').not('published_at','is',null).maybeSingle()]);if(album&&item?.public_path?.startsWith(`${group.id}/${photo.memory_id}/${photo.id}/public.`)){const {data:file}=await db.storage.from('yearbook-copies').download(item.public_path);if(file)try{photograph=await sharp(Buffer.from(await file.arrayBuffer())).resize(960,640,{fit:'cover'}).png().toBuffer();}catch{photograph=null;}}}
  const url=new URL(`/recaps/${year}`,request.url).href;const location=escape((data.stats.mostVisited??'Our favourite days').slice(0,40));const highlight=escape((data.stats.firstHangout?.title??data.memories[0]?.title??'Our favourite days').slice(0,40));const link=escape(url.slice(0,90));
  const design=Buffer.from(`<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg"><rect width="1080" height="1350" fill="none"/><rect x="48" y="48" width="984" height="1254" rx="28" fill="none" stroke="#a46b51" stroke-width="3"/><text x="100" y="155" fill="#8b5039" font-family="Georgia" font-size="35">OurLore · ${year}</text><text x="100" y="230" fill="#271f1b" font-family="Georgia" font-size="52">The year we shared.</text><rect x="60" y="270" width="960" height="640" rx="18" fill="${photograph?'none':'#d9c6ad'}" stroke="#a46b51" stroke-width="2"/><text x="100" y="970" fill="#271f1b" font-family="Arial" font-size="42">${data.stats.hangouts} hangouts · ${data.stats.photos} photographs</text><text x="100" y="1030" fill="#271f1b" font-family="Arial" font-size="42">${data.stats.videos} videos · ${data.stats.places} places</text><text x="100" y="1100" fill="#8b5039" font-family="Georgia" font-size="33">${highlight}</text><text x="100" y="1160" fill="#8b5039" font-family="Georgia" font-size="33">${location}</text><text x="100" y="1250" fill="#271f1b" font-family="Arial" font-size="24">${link}</text></svg>`);
  const layers=photograph?[{input:photograph,left:60,top:270}, {input:design,left:0,top:0}]:[{input:design,left:0,top:0}];
  // The frame is drawn after the photograph; the overlay SVG is transparent outside its elements.
  const png=await sharp({create:{width:1080,height:1350,channels:4,background:'#f5ebdc'}}).composite(layers).png().toBuffer();
  return new Response(new Uint8Array(png),{headers:{'Content-Type':'image/png','Content-Disposition':`attachment; filename="ourlore-${year}.png"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
