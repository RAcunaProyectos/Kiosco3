import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

export async function middleware(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith('/app')) return NextResponse.next();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    if (request.cookies.has('kiosco_session')) return NextResponse.next();
    return NextResponse.redirect(new URL('/login?returnTo=' + encodeURIComponent(request.nextUrl.pathname), request.url));
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseKey, { cookies: { getAll: () => request.cookies.getAll(), setAll: (values) => values.forEach(({ name, value, options }) => { response.cookies.set(name, value, options); }) } });
  const { data: { user } } = await supabase.auth.getUser();
  if (user) return response;
  return NextResponse.redirect(new URL('/login?returnTo=' + encodeURIComponent(request.nextUrl.pathname), request.url));
}

export const config = { matcher: ['/app/:path*'] };
