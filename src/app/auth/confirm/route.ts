import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const hash = request.nextUrl.searchParams.get('token_hash');
  const type = request.nextUrl.searchParams.get('type');
  const next = request.nextUrl.searchParams.get('next');
  const destination =
    type === 'recovery' && next === '/reset-password'
      ? '/reset-password'
      : '/onboarding';
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(
          next === '/reset-password' ? '/reset-password' : '/onboarding',
          request.url,
        ),
      );
  }
  if (hash && (type === 'signup' || type === 'email' || type === 'recovery')) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: hash, type });
    if (!error) return NextResponse.redirect(new URL(destination, request.url));
  }
  return NextResponse.redirect(
    new URL(
      '/access-denied?error=The%20link%20is%20invalid%20or%20expired.',
      request.url,
    ),
  );
}
