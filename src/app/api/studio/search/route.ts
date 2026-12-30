import { NextRequest, NextResponse } from 'next/server';
import { requireStudioMembership } from '@/lib/auth';
import { searchStudioRecords } from '@/services/studio-search';

export async function GET(request: NextRequest) {
  const { membership } = await requireStudioMembership();
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (query.length < 2 || query.length > 80) return NextResponse.json({ results: [] });
  const results = await searchStudioRecords(membership.group_id, query);
  return NextResponse.json({ results }, { headers: { 'Cache-Control': 'private, no-store' } });
}
