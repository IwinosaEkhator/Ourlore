import nextEnv from '@next/env';
import { createClient } from '@supabase/supabase-js';

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw Error('Supabase server credentials required');
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const now = new Date();
const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit',
}).formatToParts(now);
const datePart = (type) => parts.find((part) => part.type === type)?.value;
const today = `${datePart('year')}-${datePart('month')}-${datePart('day')}`;

async function rows(query, label) {
  const { data, error } = await query;
  if (error) throw Error(`Friendship dispatch (${label}): ${error.message}`);
  return data ?? [];
}
async function allRows(table, select, filter = (query) => query) {
  const found = [];
  let lastId = null;
  for (;;) {
    let query = filter(admin.from(table).select(select)).order('id').limit(500);
    if (lastId) query = query.gt('id', lastId);
    const batch = await rows(query, table);
    found.push(...batch);
    if (batch.length < 500) return found;
    lastId = batch.at(-1).id;
  }
}

let accepted = 0;
let skipped = 0;
async function send(groupId, userId, kind, body, path, eventKey) {
  const pref = await rows(admin.from('notification_preferences').select('enabled')
    .eq('group_id', groupId).eq('user_id', userId).eq('kind', kind).limit(1), 'preferences');
  if (pref[0]?.enabled === false) { skipped++; return; }
  const key = `${eventKey}:${userId}`;
  const existing = await rows(admin.from('studio_notifications').select('id')
    .eq('event_key', key).limit(1), 'existing notification');
  if (existing.length) { skipped++; return; }
  const { error } = await admin.from('studio_notifications').upsert({
    group_id: groupId, user_id: userId, kind, body, target_path: path, event_key: key,
  }, { onConflict: 'event_key', ignoreDuplicates: true });
  if (error) throw Error(`Friendship dispatch (insert): ${error.message}`);
  accepted++;
}

const groups = await allRows('groups', 'id,anniversary');
for (const group of groups) {
  const members = await rows(admin.from('group_memberships').select('user_id')
    .eq('group_id', group.id).eq('status', 'active').limit(1000), 'memberships');
  if (members.length === 1000) throw Error('Friendship dispatch: group member limit reached; paginate memberships.');
  const ids = members.map((member) => member.user_id);
  if (!ids.length) continue;
  const active = new Set(ids);

  const capsules = await allRows('time_capsules', 'id,kind,creator_id,title,opens_at',
    (q) => q.eq('group_id', group.id).eq('status', 'sealed').lte('opens_at', now.toISOString()));
  for (const capsule of capsules) {
    const recipients = capsule.kind === 'group' ? ids : capsule.kind === 'self'
      ? [capsule.creator_id]
      : (await rows(admin.from('capsule_recipients').select('user_id')
        .eq('group_id', group.id).eq('capsule_id', capsule.id), 'capsule recipients'))
        .map((recipient) => recipient.user_id);
    for (const userId of recipients.filter((id) => active.has(id))) {
      await send(group.id, userId, 'capsule', `Your time capsule "${capsule.title}" is open.`,
        '/studio/friendship#capsules', `capsule:${capsule.id}`);
    }
  }

  // Only birthdays explicitly visible to the group produce notifications.
  for (let offset = 0; offset < ids.length; offset += 100) {
    const profiles = await rows(admin.from('profiles')
      .select('user_id,display_name,birthday,birthday_visible')
      .in('user_id', ids.slice(offset, offset + 100)).eq('birthday_visible', true), 'birthdays');
    for (const profile of profiles) {
      if (profile.birthday?.slice(5) !== today.slice(5)) continue;
      for (const userId of ids) await send(group.id, userId, 'celebration',
        `${profile.display_name || 'A friend'} has a birthday today.`,
        '/studio/friendship#celebrations', `birthday:${today}:${profile.user_id}`);
    }
  }
  if (group.anniversary?.slice(5) === today.slice(5)) {
    for (const userId of ids) await send(group.id, userId, 'celebration',
      'It is your group anniversary today.', '/studio/friendship#celebrations',
      `anniversary:${today}:${group.id}`);
  }

  const milestones = await allRows('friendship_milestones', 'id,title',
    (q) => q.eq('group_id', group.id).eq('occurs_on', today));
  for (const milestone of milestones) {
    for (const userId of ids) await send(group.id, userId, 'celebration',
      `Today: ${milestone.title}.`, '/studio/friendship#celebrations',
      `milestone:${milestone.id}`);
  }

  const recaps = await allRows('yearly_recaps', 'id,year,published_at',
    (q) => q.eq('group_id', group.id).not('published_at', 'is', null)
      .gte('published_at', new Date(now.getTime() - 7 * 86400000).toISOString()));
  for (const recap of recaps) {
    for (const userId of ids) await send(group.id, userId, 'recap',
      `${recap.year} recap is ready.`, '/studio/recaps', `recap:${recap.id}`);
  }
}
console.log(`Friendship notifications: ${accepted} accepted, ${skipped} already present or disabled.`);
