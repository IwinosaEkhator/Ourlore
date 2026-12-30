import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { listMemories, type ArchiveFilters } from '@/services/memory-archive';
import { FormMessage } from '@/components/auth-panel';

function storyLine(story: string | null) {
  const text = (story ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const sentence = text.match(/^.{1,135}?(?:[.!?](?=\s|$)|$)/)?.[0] ?? text;
  return sentence.length > 140 ? `${sentence.slice(0, 137).trimEnd()}…` : sentence;
}

export default async function Page({ searchParams }: { searchParams: Promise<ArchiveFilters & { notice?: string; error?: string }> }) {
  const { membership } = await requireStudioMembership();
  const filters = await searchParams;
  const archive = await listMemories(membership.group_id, filters);
  const db = await createSupabaseServerClient();
  const [{ data: members }, { data: locations }, { data: media }] = await Promise.all([
    db.from('group_memberships').select('user_id').eq('group_id', membership.group_id).eq('status', 'active'),
    db.from('memories').select('location_name').eq('group_id', membership.group_id).not('location_name', 'is', null).limit(500),
    archive.items.length
      ? db.from('media_items').select('id,memory_id').eq('group_id', membership.group_id).eq('kind', 'photo').in('memory_id', archive.items.map(item => item.id)).order('created_at').limit(120)
      : Promise.resolve({ data: [] as { id: string; memory_id: string }[] }),
  ]);
  const ids = (members ?? []).map(member => member.user_id);
  const { data: profiles } = ids.length
    ? await db.from('studio_profiles').select('user_id,display_name').in('user_id', ids)
    : { data: [] };
  const places = [...new Set((locations ?? []).map(item => item.location_name).filter(Boolean))];
  const covers = new Map<string, string>();
  for (const item of media ?? []) if (!covers.has(item.memory_id)) covers.set(item.memory_id, item.id);
  const activeFilters = ['year', 'month', 'location', 'friend', 'media', 'sort', 'view'].filter(key => {
    const value = filters[key as keyof ArchiveFilters];
    return Boolean(value && value !== 'newest' && value !== 'grid');
  });
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (typeof value === 'string' && !['notice', 'error', 'page'].includes(key)) params.set(key, value);
    params.set('page', String(page));
    return `/studio/memories?${params}`;
  };

  return <main className="pb-24">
    <p className="eyebrow">PRIVATE GROUP ARCHIVE</p>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
      <h1 className="editorial-heading">Memories.</h1>
      <Link className="button" href="/studio/memories/new">+ Create hangout</Link>
    </div>
    <FormMessage notice={filters.notice} error={filters.error}/>
    <nav className="mt-7 mb-5 flex flex-wrap gap-2 border-b border-[var(--line)] pb-3 font-sans text-sm" aria-label="Memory types">
      <Link className="studio-tab-active px-4 py-2" href="/studio/memories">Hangouts</Link>
      <Link className="px-4 py-2" href="/studio/photos">Photos</Link>
      <Link className="px-4 py-2" href="/studio/videos">Videos</Link>
    </nav>
    <form className="font-sans text-sm">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[220px] flex-1 sm:max-w-lg">Search memories
          <input className="field mt-1" type="search" name="q" defaultValue={filters.q ?? ''} placeholder="A name, place or story"/>
        </label>
        <button className="button" type="submit">Search</button>
        {(filters.q || activeFilters.length > 0) && <Link href="/studio/memories" className="px-2 py-3 underline underline-offset-4">Clear</Link>}
      </div>
      <details className="group mt-3 border-b border-[var(--line)] pb-3" open={activeFilters.length > 0}>
        <summary className="w-fit cursor-pointer select-none py-2 font-semibold text-[var(--accent)] marker:text-[var(--accent)]">Filters{activeFilters.length ? ` (${activeFilters.length})` : ''}</summary>
        <div className="mt-3 grid gap-3 rounded-md border border-[var(--line)] bg-[var(--cream)] p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label>Year<input className="field mt-1" type="number" name="year" min="1990" max="2100" placeholder="All years" defaultValue={filters.year ?? ''}/></label>
          <label>Month<select className="field mt-1" name="month" defaultValue={filters.month ?? ''}><option value="">All months</option>{Array.from({ length: 12 }, (_, index) => <option key={index} value={index + 1}>{new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(2026, index, 1))}</option>)}</select></label>
          <label>Location<select className="field mt-1" name="location" defaultValue={filters.location ?? ''}><option value="">All locations</option>{places.map(place => <option key={place} value={place}>{place}</option>)}</select></label>
          <label>Friend<select className="field mt-1" name="friend" defaultValue={filters.friend ?? ''}><option value="">All friends</option>{(profiles ?? []).map(profile => <option key={profile.user_id} value={profile.user_id}>{profile.display_name || 'Friend'}</option>)}</select></label>
          <label>Media<select className="field mt-1" name="media" defaultValue={filters.media ?? ''}><option value="">Any media</option><option value="photo">Photos</option><option value="video">Videos</option></select></label>
          <label>Sort<select className="field mt-1" name="sort" defaultValue={filters.sort ?? 'newest'}><option value="newest">Newest memories</option><option value="oldest">Oldest memories</option><option value="added">Recently added</option></select></label>
          <label>View<select className="field mt-1" name="view" defaultValue={filters.view ?? 'grid'}><option value="grid">Grid</option><option value="timeline">Timeline</option></select></label>
          <div className="flex items-end"><button className="button w-full" type="submit">Apply filters</button></div>
        </div>
      </details>
    </form>
    <div className="my-5 flex flex-wrap justify-between gap-3 font-sans text-sm">
      <p className="muted">{archive.count} {archive.count === 1 ? 'memory' : 'memories'}</p>
      <Link className="underline underline-offset-4" href="/studio/locations">Browse by location →</Link>
    </div>
    {archive.items.length
      ? <div className={filters.view === 'timeline' ? 'space-y-6 border-l border-[var(--line)] pl-6' : 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3'}>
        {archive.items.map(memory => {
          const cover = memory.cover_media_id || covers.get(memory.id);
          const line = storyLine(memory.story);
          return <Link href={`/studio/memories/${memory.id}`} className="paper-card group block overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] motion-reduce:transform-none" key={memory.id}>
            <div className="relative aspect-[4/3] overflow-hidden bg-[#d5c6ae]">
              {cover
                ? <img src={`/api/studio/media/${cover}?variant=preview`} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.025] motion-reduce:transform-none"/>
                : <div className="flex h-full items-end bg-[linear-gradient(135deg,#d5c6ae,#e9ddc8)] p-6 text-3xl italic text-[#263b35]">{memory.category}</div>}
              <span className="absolute bottom-3 left-3 bg-[#fffaf1e8] px-2.5 py-1 font-sans text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]">{memory.category}</span>
            </div>
            <div className="p-5">
              <p className="font-sans text-xs font-medium uppercase tracking-widest text-[var(--accent)]">{memory.starts_at ? new Date(memory.starts_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' }) : 'Date not set'}{memory.location_name ? ` · ${memory.location_name}` : ''}</p>
              <h2 className="mt-3 text-2xl leading-tight group-hover:underline">{memory.title}</h2>
              {line && <p className="muted mt-3 line-clamp-2 font-sans text-sm leading-relaxed">{line}</p>}
            </div>
          </Link>;
        })}
      </div>
      : <div className="empty-frame mt-8"><h2 className="text-3xl">More good days to come.</h2><p className="mt-3 font-sans text-sm">{Object.keys(filters).some(key => !['notice', 'error'].includes(key)) ? 'No memories match these filters.' : 'No memories have been added yet.'}</p></div>}
    <div className="mt-8 flex justify-between font-sans text-sm">
      {archive.page > 1 ? <Link className="button button-outline" href={pageHref(archive.page - 1)}>← Previous</Link> : <span/>}
      {archive.page * archive.pageSize < archive.count && <Link className="button button-outline" href={pageHref(archive.page + 1)}>Next →</Link>}
    </div>
  </main>;
}
