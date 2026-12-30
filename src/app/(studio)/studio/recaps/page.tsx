import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { loadRecap } from '@/services/recaps';
import { generateRecap } from '@/features/recaps/actions';
import { SubmitButton } from '@/components/submit-button';

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { membership } = await requireStudioMembership();
  const db = await createSupabaseServerClient();
  const [{ data: recaps }, { data: latest }] = await Promise.all([
    db.from('yearly_recaps').select('year,published_at,cover_media_id').eq('group_id', membership.group_id).is('person_id', null).order('year', { ascending: false }),
    db.from('memories').select('starts_at').eq('group_id', membership.group_id).not('starts_at', 'is', null).order('starts_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const year = latest?.starts_at ? new Date(latest.starts_at).getUTCFullYear() : null;
  const data = year ? await loadRecap(membership.group_id, year, false) : null;
  const existing = recaps?.find(recap => recap.year === year);
  const cover = data?.media.find(item => item.id === existing?.cover_media_id && item.kind === 'photo') ?? data?.media.find(item => item.kind === 'photo');
  const { error } = await searchParams;
  return <main className="max-w-5xl py-12 pb-24">
    <p className="eyebrow">STUDIO / RECAPS</p><h1 className="editorial-heading my-6">Every year, a story.</h1>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {year && data && <section className="relative mt-8 overflow-hidden rounded-xl bg-[#282723] text-[#fffaf1]">
      {cover && <img src={`/api/studio/media/${cover.id}?variant=preview`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50"/>}
      <div className="absolute inset-0 bg-gradient-to-r from-[#172321ee] via-[#1723219c] to-transparent"/>
      <div className="relative flex min-h-[430px] flex-col justify-end p-7 sm:p-12">
        <p className="font-sans text-xs uppercase tracking-[.25em]">THE DAYS WE KEPT</p>
        <h2 className="mt-4 text-6xl leading-none sm:text-8xl">{year}.</h2>
        <p className="mt-5 max-w-xl font-sans text-sm leading-relaxed">{data.stats.memoriesContributed} {data.stats.memoriesContributed === 1 ? 'memory' : 'memories'} · {data.stats.photos} photographs{data.stats.mostEventfulMonth ? ` · ${data.stats.mostEventfulMonth} was full of stories` : ''}</p>
        <div className="mt-7">{existing ? <Link className="button w-fit bg-[#fffaf1] text-[var(--ink)]" href={`/studio/recaps/${year}`}>Relive {year} →</Link> : <form action={generateRecap}><input type="hidden" name="year" value={year}/><SubmitButton>Create the {year} recap →</SubmitButton></form>}</div>
      </div>
    </section>}
    <details className="paper-card mt-8 p-5"><summary className="cursor-pointer font-sans font-semibold">Generate another year</summary><form action={generateRecap} className="mt-5 flex flex-wrap items-end gap-4 font-sans text-sm"><label>Year<input className="field mt-2 block" type="number" name="year" min="1900" max="2200" defaultValue={year ?? new Date().getFullYear()} required/></label><SubmitButton>Generate from memories</SubmitButton></form></details>
    <div className="mt-8 grid gap-4 sm:grid-cols-2">{recaps?.map(recap => <Link key={recap.year} className="paper-card p-6" href={`/studio/recaps/${recap.year}`}><span className="text-4xl">{recap.year}</span><p className="muted mt-2 font-sans text-sm">{recap.published_at ? 'Published' : 'Private draft'} · Open recap</p></Link>)}</div>
    {!recaps?.length && !year && <p className="empty-frame mt-8">Your recap archive starts with a dated memory.</p>}
  </main>;
}
