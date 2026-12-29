'use server';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireOwner } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000),
  motto: z.string().trim().max(240),
  yearbook_title: z.string().trim().max(120),
  welcome_message: z.string().trim().max(1000),
  theme_primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  theme_secondary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  anniversary: z.string().regex(/^(|\d{4}-\d{2}-\d{2})$/),
  portrait_position: z.coerce.number().int().min(0).max(100),
});
const destination = '/studio/settings/group';
export async function saveGroup(form: FormData) {
  const { user, membership } = await requireOwner();
  const parsed = schema.safeParse(Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === 'string')));
  if (!parsed.success) redirect(`${destination}?error=Check%20the%20group%20fields`);
  const supabase = await createSupabaseServerClient();
  const { data: previous } = await supabase.from('groups').select('logo_path,cover_path,portrait_path,yearbook_published,portrait_publish_consent').eq('id', membership.group_id).single();
  const uploads: Record<string, string> = {};
  const paths: string[] = [];
  for (const [field, column] of [['logo','logo_path'],['cover','cover_path'],['portrait','portrait_path']]) {
    const file = form.get(field);
    if (!(file instanceof File) || file.size === 0) continue;
    if (file.size > 5_242_880) redirect(`${destination}?error=Image%20must%20be%20under%205MB`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const png = [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v);
    const webp = new TextDecoder().decode(bytes.slice(0,4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8,12)) === 'WEBP';
    const mime = jpeg ? 'image/jpeg' : png ? 'image/png' : webp ? 'image/webp' : null;
    if (!mime || file.type !== mime) redirect(`${destination}?error=Use%20JPEG%2C%20PNG%20or%20WebP`);
    const path = `groups/${membership.group_id}/${randomUUID()}.${mime.split('/')[1]}`;
    const { error } = await supabase.storage.from('ourlore-media').upload(path, bytes, { contentType: mime });
    if (error) {
      if (paths.length) await supabase.storage.from('ourlore-media').remove(paths);
      redirect(`${destination}?error=Image%20upload%20failed`);
    }
    paths.push(path);
    uploads[column] = path;
  }
  const { error } = await supabase.from('groups').update({
    ...parsed.data, anniversary: parsed.data.anniversary || null,
    yearbook_published: form.get('yearbook_published') === 'on',
    portrait_publish_consent: !uploads.portrait_path && form.get('remove_portrait')!=='on' && form.get('portrait_publish_consent') === 'on',
    ...((uploads.cover_path||form.get('remove_cover')==='on')?{cover_publish_consent:false}:{}),
    ...Object.fromEntries(['logo','cover','portrait'].filter(key => form.get(`remove_${key}`) === 'on' && !uploads[`${key}_path`]).map(key => [`${key}_path`, null])),
    ...uploads,
  }).eq('id', membership.group_id);
  if (error) {
    if (paths.length) await supabase.storage.from('ourlore-media').remove(paths);
    redirect(`${destination}?error=Unable%20to%20save%20group`);
  }
  const oldPaths = ['logo','cover','portrait'].filter(key => uploads[`${key}_path`] || form.get(`remove_${key}`) === 'on').map(key => previous?.[`${key}_path` as keyof typeof previous]).filter((path): path is string => typeof path === 'string' && path.startsWith(`groups/${membership.group_id}/`));
  if (oldPaths.length) await supabase.storage.from('ourlore-media').remove(oldPaths);
  if(previous?.yearbook_published!== (form.get('yearbook_published')==='on') || previous?.portrait_publish_consent !== (!uploads.portrait_path && form.get('remove_portrait')!=='on' && form.get('portrait_publish_consent')==='on')) {
    await createAdminClient().from('publication_events').insert({group_id:membership.group_id,actor_id:user.id,target_type:'yearbook',target_id:membership.group_id,action:'configured'});
  }
  revalidatePath('/studio');
  revalidatePath('/studio/people');
  redirect(`${destination}?notice=Group%20updated`);
}
