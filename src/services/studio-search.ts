import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type StudioSearchResult = { label: string; hint: string; href: string; kind: 'person' | 'memory' };

export async function searchStudioRecords(groupId: string, query: string): Promise<StudioSearchResult[]> {
  const db = await createSupabaseServerClient();
  const term = query.trim().toLocaleLowerCase();
  if (term.length < 2 || term.length > 80) return [];
  const pattern = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
  const [{ data: memberships }, { data: titles }, { data: places }, { data: stories }] = await Promise.all([
    db.from('group_memberships').select('user_id').eq('group_id', groupId).eq('status', 'active').limit(500),
    db.from('memories').select('id,title,location_name').eq('group_id', groupId).ilike('title', pattern).limit(6),
    db.from('memories').select('id,title,location_name').eq('group_id', groupId).ilike('location_name', pattern).limit(6),
    db.from('memories').select('id,title,location_name').eq('group_id', groupId).ilike('story', pattern).limit(6),
  ]);
  const memberIds = (memberships ?? []).map(member => member.user_id);
  const { data: profiles } = memberIds.length
    ? await db.from('studio_profiles').select('user_id,display_name,nickname').in('user_id', memberIds)
    : { data: [] };
  const people: StudioSearchResult[] = (profiles ?? [])
    .filter(profile => `${profile.display_name ?? ''} ${profile.nickname ?? ''}`.toLocaleLowerCase().includes(term))
    .slice(0, 5)
    .map(profile => ({ label: profile.display_name || profile.nickname || 'Friend', hint: profile.nickname || 'Person', href: `/studio/people/${profile.user_id}`, kind: 'person' }));
  const unique = new Map<string, StudioSearchResult>();
  for (const memory of [...(titles ?? []), ...(places ?? []), ...(stories ?? [])]) {
    unique.set(memory.id, { label: memory.title, hint: memory.location_name || 'Memory', href: `/studio/memories/${memory.id}`, kind: 'memory' });
  }
  return [...people, ...Array.from(unique.values()).slice(0, 6)];
}
