import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseClient } from '@/lib/supabase/server';
import { safeAuthDestination } from '@/features/auth/validation';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  let destination = '/auth/confirm';
  if (code && code.length <= 2048) {
    const supabase = await createSupabaseClient('write');
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) destination = safeAuthDestination(request.nextUrl.searchParams.get('next'));
  }
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}
