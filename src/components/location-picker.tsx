'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { MapPin, Navigation, Search } from 'lucide-react';
import { PinMap } from '@/components/pin-map';

type Place = { latitude: number; longitude: number; label: string };

export function LocationPicker({ latitude, longitude, name }: { latitude?: number | null; longitude?: number | null; name?: string | null }) {
  const [lat, setLat] = useState(latitude?.toString() ?? '');
  const [lng, setLng] = useState(longitude?.toString() ?? '');
  const [placeName, setPlaceName] = useState(name ?? '');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [link, setLink] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchRequest, setSearchRequest] = useState(0);
  const searchRoot = useRef<HTMLDivElement>(null);
  const immediateSearch = useRef(false);
  const listId = useId();
  const valid = lat !== '' && lng !== '' && Number(lat) >= -90 && Number(lat) <= 90 && Number(lng) >= -180 && Number(lng) <= 180;

  useEffect(() => {
    const onOutside = (event: PointerEvent) => {
      if (!searchRoot.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 3) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams({ q: term });
        if (valid) { params.set('lat', lat); params.set('lon', lng); }
        const response = await fetch(`/api/studio/places/search?${params}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Search unavailable.');
        if (controller.signal.aborted) return;
        setResults(data.places ?? []);
        setMessage(data.places?.length ? '' : 'No places found. Try a nearby landmark or place a pin on the map.');
      } catch (error) {
        if (!controller.signal.aborted) { setResults([]); setMessage(error instanceof Error ? error.message : 'Search unavailable.'); }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, immediateSearch.current ? 0 : 550);
    immediateSearch.current = false;
    return () => { window.clearTimeout(timer); controller.abort(); };
    // Search focus is captured when the query changes; moving the pin does not repeat a search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, searchRequest]);

  function pin(latitude: number, longitude: number) {
    setLat(latitude.toFixed(6)); setLng(longitude.toFixed(6)); setMessage('Pin placed.');
  }
  function selectPlace(place: Place) {
    pin(place.latitude, place.longitude);
    setPlaceName(place.label);
    setQuery(''); setResults([]); setOpen(false); setActiveIndex(-1);
  }
  function changeQuery(value: string) {
    setQuery(value); setResults([]); setActiveIndex(-1); setMessage('');
    setSearching(value.trim().length >= 3);
    setOpen(true);
  }
  function searchNow() { immediateSearch.current = true; setOpen(true); setSearchRequest(value => value + 1); }
  function useLink() {
    const match = link.match(/(?:@|[?&#](?:q|ll|query)=)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/) ||
      link.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
      link.match(/(?:#map=\d+\/)(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
    if (!match || Math.abs(Number(match[1])) > 90 || Math.abs(Number(match[2])) > 180) {
      setMessage('We could not find coordinates in that link. Try a Google Maps or OpenStreetMap location link.'); return;
    }
    pin(Number(match[1]), Number(match[2]));
  }
  function useCurrentLocation() {
    if (!navigator.geolocation) { setMessage('Your browser does not support location access.'); return; }
    setBusy(true); setMessage('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { pin(coords.latitude, coords.longitude); setBusy(false); },
      () => { setBusy(false); setMessage('Location access was unavailable. You can search or pin a spot on the map.'); },
      { enableHighAccuracy: false, timeout: 12000 },
    );
  }

  return <section className="rounded-lg border border-[var(--line)] bg-[#f9f5ed] p-4 sm:p-5" aria-labelledby="location-heading">
    <div className="flex items-center gap-3"><MapPin size={19} className="text-[var(--accent)]" aria-hidden="true"/><h2 id="location-heading" className="font-semibold">Where did it happen?</h2><span className="muted ml-auto text-xs">Optional</span></div>
    <p className="muted mt-2 text-sm">Search for a place or tap the map to pin the exact spot.</p>
    <label className="mt-4 block font-medium" htmlFor="hangout-place-name">Place name</label>
    <input id="hangout-place-name" name="location_name" className="field mt-2" maxLength={160} value={placeName} onChange={event => setPlaceName(event.target.value)} placeholder="e.g. Lekki Conservation Centre"/>
    <div className="relative mt-4" ref={searchRoot}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="hangout-place-search">Search for a place</label>
        <input id="hangout-place-search" className="field min-w-0 flex-1" value={query} onChange={event => changeQuery(event.target.value)} onFocus={() => setOpen(true)} onKeyDown={event => {
          if (event.key === 'Escape') { setOpen(false); setActiveIndex(-1); }
          if (event.key === 'ArrowDown' && open && results.length) { event.preventDefault(); setActiveIndex(index => Math.min(index + 1, results.length - 1)); }
          if (event.key === 'ArrowUp' && open && results.length) { event.preventDefault(); setActiveIndex(index => Math.max(index - 1, 0)); }
          if (event.key === 'Enter') { event.preventDefault(); if (open && activeIndex >= 0 && results[activeIndex]) selectPlace(results[activeIndex]); else if (query.trim().length >= 3) searchNow(); }
        }} role="combobox" aria-autocomplete="list" aria-expanded={open && results.length > 0} aria-controls={listId} aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined} autoComplete="off" maxLength={120} placeholder="Search city, venue or address"/>
        <button className="button shrink-0" type="button" onClick={searchNow} disabled={query.trim().length < 3}><Search size={16} aria-hidden="true"/>{searching ? 'Searching…' : 'Find place'}</button>
      </div>
      {open && (searching || results.length > 0) && <div id={listId} role="listbox" aria-label="Place suggestions" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-auto rounded-md border border-[var(--line)] bg-[#fffdf8] shadow-lg sm:right-auto sm:w-[calc(100%-10rem)]">
        {searching && <p className="muted px-4 py-3 text-sm" role="status">Searching places…</p>}
        {!searching && results.map((place, index) => <div id={`${listId}-${index}`} role="option" aria-selected={activeIndex === index} key={`${place.latitude}-${place.longitude}-${index}`} className={`border-b border-[var(--line)] last:border-0 ${activeIndex === index ? 'bg-[#f5ede3]' : ''}`}><button type="button" className="flex w-full items-start gap-3 px-4 py-3 text-left text-sm hover:bg-[#f5ede3] focus-visible:bg-[#f5ede3]" onMouseDown={event => event.preventDefault()} onClick={() => selectPlace(place)}><MapPin size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true"/><span>{place.label}</span></button></div>)}
      </div>}
    </div>
    <PinMap latitude={valid ? Number(lat) : null} longitude={valid ? Number(lng) : null} onPick={pin}/>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs"><button type="button" className="inline-flex items-center gap-2 font-semibold text-[var(--accent)] underline underline-offset-4" onClick={useCurrentLocation} disabled={busy}><Navigation size={15} aria-hidden="true"/>Use my current location</button>{valid && <div className="flex items-center gap-3"><span className="muted">{Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}</span><button type="button" className="font-semibold text-[var(--accent)] underline" onClick={() => { setLat(''); setLng(''); setMessage('Pin removed.'); }}>Remove pin</button></div>}</div>
    {message && <p className="mt-2 text-sm" role="status">{message}</p>}
    <details className="mt-4 border-t border-[var(--line)] pt-3 text-xs text-[#625f57]"><summary className="cursor-pointer">Use a map link or enter coordinates</summary><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input className="field min-w-0 flex-1" type="url" aria-label="Google Maps or OpenStreetMap link" placeholder="Paste a map link" value={link} onChange={e => setLink(e.target.value)}/><button type="button" className="button button-outline" onClick={useLink} disabled={!link.trim()}>Use link</button></div><div className="mt-3 grid gap-3 sm:grid-cols-2"><label>Latitude<input type="number" step="any" min="-90" max="90" className="field mt-1" value={lat} onChange={e => setLat(e.target.value)}/></label><label>Longitude<input type="number" step="any" min="-180" max="180" className="field mt-1" value={lng} onChange={e => setLng(e.target.value)}/></label></div></details>
    <input type="hidden" name="latitude" value={lat}/><input type="hidden" name="longitude" value={lng}/>
  </section>;
}
