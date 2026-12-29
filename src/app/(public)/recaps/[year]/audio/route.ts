import { getPublishedGroup,sectionVisible } from '@/services/public-yearbook';import { createAdminClient } from '@/lib/supabase/admin';
export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{year:string}>}){
  const {year:raw}=await params;const year=Number(raw),group=await getPublishedGroup();if(!/^\d{4}$/.test(raw)||year<1900||year>2200||!group||!sectionVisible(group,'recap'))return new Response(null,{status:404});
  const db=createAdminClient();const {data:recap}=await db.from('yearly_recaps').select('audio_path,audio_publish_consent,audio_rights_attested_at').eq('group_id',group.id).eq('year',year).is('person_id',null).not('published_at','is',null).maybeSingle();
  if(!recap?.audio_publish_consent||!recap.audio_rights_attested_at||!recap.audio_path?.startsWith(`${group.id}/${year}/`)||!recap.audio_path.endsWith('.audio'))return new Response(null,{status:404});
  const {data}=await db.storage.from('recap-audio').createSignedUrl(recap.audio_path,30);if(!data?.signedUrl)return new Response(null,{status:404});
  return new Response(null,{status:302,headers:{Location:data.signedUrl,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'}});
}
