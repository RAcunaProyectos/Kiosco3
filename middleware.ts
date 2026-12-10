import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

const toLogin = (request: NextRequest) => NextResponse.redirect(new URL('/login?returnTo=' + encodeURIComponent(request.nextUrl.pathname), request.url));

export async function middleware(request: NextRequest) {
  const isLogin = request.nextUrl.pathname === '/login';
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    const logged = request.cookies.has('kiosco_session');
    if (isLogin) return logged ? NextResponse.redirect(new URL('/app/pos', request.url)) : NextResponse.next();
    return logged ? NextResponse.next() : toLogin(request);
  }
  // "No recordarme": las cookies renovadas se guardan sin vencimiento (se borran al cerrar el navegador).
  const remember = request.cookies.get('kiosco_remember')?.value !== '0';
  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseKey, { cookies: { getAll: () => request.cookies.getAll(), setAll: (values) => values.forEach(({ name, value, options }) => { const opts = { ...options }; if (!remember) { delete opts.maxAge; delete opts.expires; } response.cookies.set(name, value, opts); }) } });
  // getClaims verifica la firma del token acá mismo (claves asimétricas): no viaja a Supabase en cada pantalla.
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims?.sub ? claimsData.claims : null;
  if (isLogin) {
    if (!user) return response;
    // Sesión abierta: entra directo sin volver a escribir email y contraseña.
    const redirect = NextResponse.redirect(new URL('/app/pos', request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }
  if (user) return response;
  return toLogin(request);
}

export const config = { matcher: ['/app/:path*', '/login'] };
