'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(80),
  nickname: z.string().trim().max(50),
  biography: z.string().trim().max(500),
  favourite_memory: z.string().trim().max(500),
  personal_quote: z.string().trim().max(240),
  birthday: z.string().regex(/^(|\d{4}-\d{2}-\d{2})$/),
  public_name_preference: z.enum(['display_name', 'nickname']),
});
function imageType(bytes: Uint8Array): string | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  )
    return 'image/jpeg';
  if (
    bytes.length >= 8 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n)
  )
    return 'image/png';
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp';
  return null;
}
export async function saveProfile(form: FormData) {
  const { user } = await requireStudioMembership();
  const fromSettings = form.get('source') === 'settings';
  const retry = fromSettings ? '/studio/settings' : '/onboarding';
  const parsed = profileSchema.safeParse({
    display_name: form.get('display_name'),
    nickname: form.get('nickname') ?? '',
    biography: form.get('biography') ?? '',
    favourite_memory: form.get('favourite_memory') ?? '',
    personal_quote: form.get('personal_quote') ?? '',
    birthday: form.get('birthday') ?? '',
    public_name_preference: form.get('public_name_preference') ?? 'display_name',
  });
  if (!parsed.success)
    redirect(
      `${retry}?error=Enter%20a%20display%20name%20under%2080%20characters`,
    );
  const supabase = await createSupabaseServerClient();
  const file = form.get('avatar');
  let avatar_path: string | undefined;
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_097_152)
      redirect(`${retry}?error=Picture%20must%20be%20under%202MB`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = imageType(bytes);
    if (!mime || mime !== file.type)
      redirect(`${retry}?error=Use%20a%20JPEG%2C%20PNG%20or%20WebP%20picture`);
    avatar_path = `${user.id}/${randomUUID()}.${mime.split('/')[1]}`;
    const { error } = await supabase.storage
      .from('avatars')
      .upload(avatar_path, bytes, { contentType: mime, upsert: false });
    if (error) redirect(`${retry}?error=Unable%20to%20upload%20the%20picture`);
  }
  const { data: previous } = await supabase
    .from('profiles')
    .select('avatar_path,cover_path')
    .eq('user_id', user.id)
    .single();
  const cover = form.get('cover');
  let cover_path: string | undefined;
  if (cover instanceof File && cover.size > 0) {
    if (cover.size > 5_242_880) redirect(`${retry}?error=Cover%20must%20be%20under%205MB`);
    const bytes = new Uint8Array(await cover.arrayBuffer());
    const mime = imageType(bytes);
    if (!mime || mime !== cover.type) redirect(`${retry}?error=Use%20a%20JPEG%2C%20PNG%20or%20WebP%20cover`);
    cover_path = `profiles/${user.id}/${randomUUID()}.${mime.split('/')[1]}`;
    const { error } = await supabase.storage.from('ourlore-media').upload(cover_path, bytes, { contentType: mime });
    if (error) redirect(`${retry}?error=Unable%20to%20upload%20cover`);
  }
  const { error } = await supabase
    .from('profiles')
    .update({
      ...parsed.data,
      birthday: parsed.data.birthday || null,
      ...(fromSettings ? {
        yearbook_visible: form.get('yearbook_visible') === 'on',
        birthday_visible: form.get('birthday_visible') === 'on',
      } : {}),
      ...(avatar_path ? { avatar_path } : {}),
      ...(cover_path ? { cover_path } : {}),
      ...(fromSettings && form.get('remove_avatar') === 'on' && !avatar_path ? { avatar_path: null } : {}),
      ...(fromSettings && form.get('remove_cover') === 'on' && !cover_path ? { cover_path: null } : {}),
      onboarding_complete: true,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);
  if (error) {
    if (avatar_path)
      await supabase.storage.from('avatars').remove([avatar_path]);
    if (cover_path) await supabase.storage.from('ourlore-media').remove([cover_path]);
    redirect(`${retry}?error=Unable%20to%20save%20your%20profile`);
  }
  // Storage delete is server-side and scoped to the current user's old path.
  if (avatar_path && previous?.avatar_path?.startsWith(`${user.id}/`))
    await supabase.storage.from('avatars').remove([previous.avatar_path]);
  if (cover_path && previous?.cover_path?.startsWith(`profiles/${user.id}/`))
    await supabase.storage.from('ourlore-media').remove([previous.cover_path]);
  if (fromSettings && form.get('remove_avatar') === 'on' && !avatar_path && previous?.avatar_path?.startsWith(`${user.id}/`))
    await supabase.storage.from('avatars').remove([previous.avatar_path]);
  if (fromSettings && form.get('remove_cover') === 'on' && !cover_path && previous?.cover_path?.startsWith(`profiles/${user.id}/`))
    await supabase.storage.from('ourlore-media').remove([previous.cover_path]);
  revalidatePath('/studio/people');
  redirect(
    fromSettings ? '/studio/settings?notice=Profile%20updated' : '/studio',
  );
}
