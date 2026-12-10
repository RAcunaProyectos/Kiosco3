import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { createSupabaseServerClient, REMEMBER_COOKIE } from '@/supabase/server';
import { env } from '@/lib/env';

const schema = z.object({ email: z.string().trim().email(), password: z.string().min(8), remember: z.union([z.boolean(), z.literal('on'), z.literal('true'), z.literal('false')]).optional() });

function loginMessage(message: string) {
  if (/banned/i.test(message)) return 'Tu usuario está bloqueado. Comunicate con el administrador.';
  if (/invalid login|credentials/i.test(message)) return 'Email o contraseña incorrectos.';
  if (/not confirmed/i.test(message)) return 'Tu email todavía no está confirmado.';
  return 'No se pudo ingresar. Probá de nuevo.';
}

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Revisá tu email y contraseña.' }, { status: 400 });
  const remember = parsed.data.remember === undefined || parsed.data.remember === true || parsed.data.remember === 'on' || parsed.data.remember === 'true';
  const cookieStore = await cookies();
  // Recordarme = sesión que sigue abierta al volver a entrar; si no, se cierra al cerrar el navegador.
  if (remember) cookieStore.delete(REMEMBER_COOKIE); else cookieStore.set(REMEMBER_COOKIE, '0', { path: '/', sameSite: 'lax', httpOnly: true, secure: process.env.NODE_ENV === 'production' });
  const supabase = await createSupabaseServerClient({ remember });
  if (supabase) {
    const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
    if (error) return NextResponse.json({ error: loginMessage(error.message || '') }, { status: 401 });
    return NextResponse.json({ ok: true });
  }
  if (parsed.data.email !== env.DEV_ADMIN_EMAIL || parsed.data.password !== env.DEV_ADMIN_PASSWORD) return NextResponse.json({ error: 'Credenciales de desarrollo inválidas' }, { status: 401 });
  const response = NextResponse.json({ ok: true, mode: 'local' });
  response.cookies.set('kiosco_session', JSON.stringify({ email: parsed.data.email, role: 'superadmin' }), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', ...(remember ? { maxAge: 60 * 60 * 24 * 30 } : {}) });
  return response;
}
