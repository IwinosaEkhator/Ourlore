'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(80),
  nickname: z.string().trim().max(50),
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
    .select('avatar_path')
    .eq('user_id', user.id)
    .single();
  const { error } = await supabase
    .from('profiles')
    .update({
      ...parsed.data,
      ...(avatar_path ? { avatar_path } : {}),
      onboarding_complete: true,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);
  if (error) {
    if (avatar_path)
      await supabase.storage.from('avatars').remove([avatar_path]);
    redirect(`${retry}?error=Unable%20to%20save%20your%20profile`);
  }
  // Storage delete is server-side and scoped to the current user's old path.
  if (avatar_path && previous?.avatar_path?.startsWith(`${user.id}/`))
    await supabase.storage.from('avatars').remove([previous.avatar_path]);
  redirect(
    fromSettings ? '/studio/settings?notice=Profile%20updated' : '/studio',
  );
}
