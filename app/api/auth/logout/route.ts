import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/supabase/server';

/** Cierra la sesión: la de Supabase (modo nube) y la cookie del modo local. */
export async function POST() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut().catch(() => undefined);
  const response = NextResponse.json({ ok: true });
  response.cookies.set('kiosco_session', '', { path: '/', maxAge: 0 });
  return response;
}
