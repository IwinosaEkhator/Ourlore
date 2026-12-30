'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import type { StudioSearchResult } from '@/services/studio-search';

const destinations = [
  { label: 'Studio home', hint: 'Overview', href: '/studio' },
  { label: 'Memories', hint: 'Browse hangouts', href: '/studio/memories' },
  { label: 'Add memory', hint: 'Create a hangout', href: '/studio/memories/new' },
  { label: 'Photos', hint: 'Private gallery', href: '/studio/photos' },
  { label: 'Videos', hint: 'Private gallery', href: '/studio/videos' },
  { label: 'People', hint: 'Friend profiles', href: '/studio/people' },
  { label: 'Places', hint: 'Visited locations', href: '/studio/locations' },
  { label: 'Publishing', hint: 'Review public content', href: '/studio/publishing' },
  { label: 'Settings', hint: 'Group and account', href: '/studio/settings' },
];

export function StudioCommandMenu() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [records, setRecords] = useState<StudioSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pages = destinations.filter(item => `${item.label} ${item.hint}`.toLowerCase().includes(query.trim().toLowerCase()));
  const matches = [...pages, ...records];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(value => !value);
      } else if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);
  useEffect(() => {
    const term = query.trim();
    if (!open || term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/studio/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Search unavailable');
        const data = await response.json() as { results: StudioSearchResult[] };
        if (!controller.signal.aborted) { setRecords(data.results); setSearchError(false); }
      } catch {
        if (!controller.signal.aborted) { setRecords([]); setSearchError(true); }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, query]);

  const navigate = (href: string) => { setOpen(false); setQuery(''); setRecords([]); router.push(href); };
  return <>
    <button type="button" className="studio-search" onClick={() => setOpen(true)} aria-label="Open Studio search" aria-keyshortcuts="Control+K Meta+K"><Search size={16} aria-hidden="true"/><span>Go to.</span><kbd>⌘ K</kbd></button>
    {open && <div className="command-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-label="Studio search" className="command-panel">
        <div className="command-input-row"><Search size={20} aria-hidden="true"/><input ref={input} type="search" aria-label="Search Studio pages, people and memories" placeholder="Search pages, people or memories" value={query} maxLength={80} onChange={event => { setQuery(event.target.value); setRecords([]); setSearching(event.target.value.trim().length >= 2); setSearchError(false); setActive(0); }} onKeyDown={event => {
          if (event.key === 'ArrowDown') { event.preventDefault(); setActive(index => Math.min(index + 1, matches.length - 1)); }
          if (event.key === 'ArrowUp') { event.preventDefault(); setActive(index => Math.max(index - 1, 0)); }
          if (event.key === 'Enter' && matches[active]) navigate(matches[active].href);
        }}/><button type="button" onClick={() => setOpen(false)} aria-label="Close search"><kbd>Esc</kbd></button></div>
        <div className="command-results" role="listbox" aria-label="Studio search results">
          {matches.length ? matches.map((item, index) => <button key={item.href} type="button" role="option" aria-selected={index === active} className="command-result" onMouseEnter={() => setActive(index)} onClick={() => navigate(item.href)}><span>{item.label}<small>{'kind' in item ? `${item.kind === 'person' ? 'Person' : 'Memory'} · ${item.hint}` : item.hint}</small></span><span aria-hidden="true">→</span></button>) : <p className="muted p-5 font-sans text-sm">{searchError ? 'Search is unavailable. Try again.' : searching ? 'Searching people and memories…' : 'No matching pages, people or memories.'}</p>}
          {searching && matches.length > 0 && <p className="muted px-5 py-2 font-sans text-xs" role="status">Searching people and memories…</p>}
        </div>
        <p className="command-footer">↑ ↓ to move · Enter to open · Esc to close</p>
      </div>
    </div>}
  </>;
}
