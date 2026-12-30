import Link from 'next/link';
import { getPublishedGroup, sectionVisible } from '@/services/public-yearbook';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadRecap } from '@/services/recaps';

export const dynamic = 'force-dynamic';
export default async function Page() {
  const group = await getPublishedGroup();
  const { data: recaps } = group && sectionVisible(group, 'recap')
    ? await createAdminClient().from('yearly_recaps').select('year,cover_media_id').eq('group_id', group.id).is('person_id', null).not('published_at', 'is', null).order('year', { ascending: false })
    : { data: [] };
  const latest = recaps?.[0];
  const data = latest && group ? await loadRecap(group.id, latest.year, true) : null;
  const cover = data?.media.find(item => item.id === latest?.cover_media_id && item.kind === 'photo') ?? data?.media.find(item => item.kind === 'photo');
  return <main className="yearbook-content public-recaps min-h-[65vh] py-16 md:py-24">
    <p className="eyebrow">YEARLY RECAPS</p><h1 className="editorial-heading my-6">All our years.</h1>
    {latest && data && <Link href={`/recaps/${latest.year}`} className="group relative mt-12 flex min-h-[min(65svh,620px)] flex-col justify-end overflow-hidden rounded-xl bg-[#26312b] p-7 text-[#fffaf1] sm:p-12">
      {cover && <img src={`/yearbook/media/${cover.id}`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50 transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transform-none"/>}
      <div className="absolute inset-0 bg-gradient-to-r from-[#172321ed] via-[#17232182] to-transparent"/>
      <div className="relative"><p className="font-sans text-xs uppercase tracking-[.25em]">THE DAYS WE SHARED</p><h2 className="mt-4 text-6xl sm:text-8xl">{latest.year}.</h2><p className="mt-4 font-sans text-sm">{data.stats.memoriesContributed} {data.stats.memoriesContributed === 1 ? 'memory' : 'memories'} · {data.stats.photos} photographs{data.stats.places ? ` · ${data.stats.places} places` : ''}</p><span className="mt-7 inline-block border border-white px-5 py-3 font-sans text-sm font-semibold">Relive {latest.year} →</span></div>
    </Link>}
    {recaps && recaps.length > 1 && <div className="mt-12 grid gap-4 sm:grid-cols-3">{recaps.slice(1).map(recap => <Link className="recap-year-link p-8 text-5xl" href={`/recaps/${recap.year}`} key={recap.year}>{recap.year}<span className="mt-4 block font-sans text-sm underline">Watch the story</span></Link>)}</div>}
    {!recaps?.length && <p className="empty-frame mt-8">The first year will appear here when the group chooses to share its recap.</p>}
  </main>;
}
