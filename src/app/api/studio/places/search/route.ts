import { NextRequest, NextResponse } from 'next/server';
import { requireStudioMembership } from '@/lib/auth';

export async function GET(request: NextRequest) {
  await requireStudioMembership();
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (query.length < 3 || query.length > 120) return NextResponse.json({ error: 'Enter at least three characters.' }, { status: 400 });
  const requestedLat = Number(request.nextUrl.searchParams.get('lat'));
  const requestedLon = Number(request.nextUrl.searchParams.get('lon'));
  const hasFocus = request.nextUrl.searchParams.has('lat') && request.nextUrl.searchParams.has('lon') &&
    Number.isFinite(requestedLat) && Math.abs(requestedLat) <= 90 && Number.isFinite(requestedLon) && Math.abs(requestedLon) <= 180;
  try {
    const url = new URL('https://photon.komoot.io/api/');
    url.searchParams.set('q', query);
    url.searchParams.set('limit', '7');
    url.searchParams.set('lat', String(hasFocus ? requestedLat : 6.5244));
    url.searchParams.set('lon', String(hasFocus ? requestedLon : 3.3792));
    const response = await fetch(url, { headers: { 'User-Agent': 'OurLore/1.0 (place search for member hangouts)' }, signal: AbortSignal.timeout(8000), next: { revalidate: 3600 } });
    if (!response.ok) throw new Error('Place search unavailable');
    const data = await response.json() as { features?: { geometry?: { coordinates?: number[] }; properties?: Record<string, unknown> }[] };
    const places = (data.features ?? []).flatMap(feature => {
      const [longitude, latitude] = feature.geometry?.coordinates ?? [];
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
      const parts = ['name', 'street', 'city', 'state', 'country'].map(key => feature.properties?.[key]).filter((part): part is string => typeof part === 'string' && part.length > 0);
      return [{ latitude, longitude, label: [...new Set(parts)].join(', ').slice(0, 160) }];
    });
    return NextResponse.json({ places });
  } catch {
    return NextResponse.json({ error: 'Place search is unavailable. You can still pin a spot on the map.' }, { status: 503 });
  }
}
