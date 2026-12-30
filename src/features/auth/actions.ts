'use server';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { invitationIsUsable } from '@/lib/access';
import { consumeRateLimit } from '@/lib/rate-limit';

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(12).max(128);
const token = z.string().regex(/^[a-f0-9]{64}$/);
function originFromHeaders(h: Headers) {
  const origin = h.get('origin');
  const host = h.get('host');
  if (!origin || new URL(origin).host !== host)
    throw new Error('Invalid request origin');
  return origin;
}
function fail(path: string, reason: string): never {
  redirect(`${path}?error=${encodeURIComponent(reason)}`);
}

export async function signIn(form: FormData) {
  const parsed = z
    .object({ email, password: z.string().min(1) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) fail('/login', 'Check your email and password.');
  if (!await consumeRateLimit('sign_in',parsed.data.email,10,600)) fail('/login','Too many sign-in attempts. Try again in ten minutes.');
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error)
    fail(
      '/login',
      'Unable to sign in. Check your details or verify your email.',
    );
  redirect('/studio');
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  if (error) redirect('/studio/settings?error=Unable%20to%20sign%20out');
  redirect('/login?notice=You%20have%20signed%20out');
}

export async function createInvitedAccount(form: FormData) {
  const parsed = z
    .object({ email, password, token })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    fail(
      '/access-denied',
      'Invalid invitation or password. Use at least 12 characters.',
    );
  const { email: address, password: secret, token: raw } = parsed.data;
  if (!await consumeRateLimit('signup',address,5,3600)) fail('/access-denied','Too many attempts. Try again later.');
  const admin = createAdminClient();
  const hash = createHash('sha256').update(raw).digest('hex');
  const { data: invite } = await admin
    .from('invitations')
    .select('id,email,status,expires_at')
    .eq('token_hash', hash)
    .eq('email', address)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (!invite || !invitationIsUsable(invite, address, new Date()))
    fail('/access-denied', 'This invitation has expired or is unavailable.');
  const origin = originFromHeaders(await headers());
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: address,
    password: secret,
    options: {
      data: { ourlore_invitation: raw },
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });
  if (error)
    fail(
      '/access-denied',
      'Account creation failed. This email may already have an account; sign in to accept the invitation.',
    );
  if (!data.user || data.user.identities?.length === 0)
    fail(
      '/access-denied',
      'This email may already have an account. Sign in and open the invitation again.',
    );
  redirect(`/verify-email?email=${encodeURIComponent(address)}`);
}

export async function resendVerification(form: FormData) {
  const parsed = email.safeParse(form.get('email'));
  if (!parsed.success) fail('/verify-email', 'Enter a valid email address.');
  if (!await consumeRateLimit('verify_email',parsed.data,5,3600)) fail('/verify-email','Try again later.');
  const origin = originFromHeaders(await headers());
  const supabase = await createSupabaseServerClient();
  await supabase.auth.resend({
    type: 'signup',
    email: parsed.data,
    options: { emailRedirectTo: `${origin}/auth/confirm` },
  });
  redirect(
    '/verify-email?notice=If%20an%20unverified%20account%20exists%2C%20a%20new%20link%20is%20on%20its%20way.',
  );
}

export async function requestPasswordReset(form: FormData) {
  const parsed = email.safeParse(form.get('email'));
  if (!parsed.success) fail('/forgot-password', 'Enter a valid email address.');
  if (!await consumeRateLimit('password_reset',parsed.data,5,3600)) fail('/forgot-password','Try again later.');
  const origin = originFromHeaders(await headers());
  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${origin}/auth/confirm?next=/reset-password`,
  });
  redirect(
    '/forgot-password?notice=If%20your%20account%20exists%2C%20a%20reset%20link%20is%20on%20its%20way.',
  );
}

export async function updatePassword(form: FormData) {
  const parsed = password.safeParse(form.get('password'));
  if (!parsed.success)
    fail('/reset-password', 'Use a password of at least 12 characters.');
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect('/forgot-password');
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error)
    fail(
      '/reset-password',
      'Unable to update your password. Request a new link.',
    );
  await supabase.auth.signOut({ scope: 'global' });
  redirect('/login?notice=Password%20updated.%20Please%20sign%20in.');
}

export async function acceptExistingAccount(form: FormData) {
  const parsed = token.safeParse(form.get('token'));
  if (!parsed.success) fail('/access-denied', 'Invalid invitation.');
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) redirect('/login');
  const { error } = await supabase.rpc('accept_existing_invitation', {
    raw_token: parsed.data,
  });
  if (error)
    fail(
      '/access-denied',
      'This invitation has expired or does not match your account.',
    );
  redirect('/onboarding');
}
