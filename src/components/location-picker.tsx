'use client';

import { useState } from 'react';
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
  const valid = lat !== '' && lng !== '' && Number(lat) >= -90 && Number(lat) <= 90 && Number(lng) >= -180 && Number(lng) <= 180;
  function pin(latitude: number, longitude: number) {
    setLat(latitude.toFixed(6)); setLng(longitude.toFixed(6)); setMessage('Pin placed.');
  }
  async function search() {
    if (query.trim().length < 3) return;
    setBusy(true); setResults([]); setMessage('');
    try {
      const response = await fetch(`/api/studio/places/search?q=${encodeURIComponent(query.trim())}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Search unavailable.');
      setResults(data.places ?? []);
      if (!data.places?.length) setMessage('No places found. Try a nearby landmark or place a pin on the map.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Search unavailable.'); }
    finally { setBusy(false); }
  }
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
    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
      <label className="sr-only" htmlFor="hangout-place-search">Search for a place</label>
      <input id="hangout-place-search" className="field min-w-0 flex-1" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void search(); } }} placeholder="Search city, venue or address"/>
      <button className="button shrink-0" type="button" onClick={() => void search()} disabled={busy || query.trim().length < 3}><Search size={16} aria-hidden="true"/>{busy ? 'Searching…' : 'Find place'}</button>
    </div>
    {results.length > 0 && <div className="mt-2 max-h-48 overflow-auto rounded border border-[var(--line)] bg-white" aria-label="Place search results">{results.map((place, index) => <button type="button" key={`${place.latitude}-${place.longitude}-${index}`} className="block w-full border-b border-[var(--line)] px-4 py-3 text-left text-sm hover:bg-[#f5ede3] focus-visible:bg-[#f5ede3]" onClick={() => { pin(place.latitude, place.longitude); setPlaceName(place.label); setResults([]); }}>{place.label}</button>)}</div>}
    <PinMap latitude={valid ? Number(lat) : null} longitude={valid ? Number(lng) : null} onPick={pin}/>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs"><button type="button" className="inline-flex items-center gap-2 font-semibold text-[var(--accent)] underline underline-offset-4" onClick={useCurrentLocation} disabled={busy}><Navigation size={15} aria-hidden="true"/>Use my current location</button>{valid && <div className="flex items-center gap-3"><span className="muted">{Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}</span><button type="button" className="font-semibold text-[var(--accent)] underline" onClick={() => { setLat(''); setLng(''); setMessage('Pin removed.'); }}>Remove pin</button></div>}</div>
    {message && <p className="mt-2 text-sm" role="status">{message}</p>}
    <details className="mt-4 border-t border-[var(--line)] pt-3 text-xs text-[#625f57]"><summary className="cursor-pointer">Use a map link or enter coordinates</summary><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input className="field min-w-0 flex-1" type="url" aria-label="Google Maps or OpenStreetMap link" placeholder="Paste a map link" value={link} onChange={e => setLink(e.target.value)}/><button type="button" className="button button-outline" onClick={useLink} disabled={!link.trim()}>Use link</button></div><div className="mt-3 grid gap-3 sm:grid-cols-2"><label>Latitude<input type="number" step="any" min="-90" max="90" className="field mt-1" value={lat} onChange={e => setLat(e.target.value)}/></label><label>Longitude<input type="number" step="any" min="-180" max="180" className="field mt-1" value={lng} onChange={e => setLng(e.target.value)}/></label></div></details>
    <input type="hidden" name="latitude" value={lat}/><input type="hidden" name="longitude" value={lng}/>
  </section>;
}
