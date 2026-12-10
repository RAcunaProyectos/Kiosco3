import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';

/** Cookie que marca "no recordarme": la sesión dura hasta cerrar el navegador. */
export const REMEMBER_COOKIE = 'kiosco_remember';

/** Si el usuario no quiso que lo recuerden, las cookies de sesión se guardan sin vencimiento (se borran al cerrar). */
export function sessionCookieOptions<T extends { maxAge?: number; expires?: Date }>(options: T, remember: boolean): T {
  if (remember) return options;
  const rest = { ...options }; delete rest.maxAge; delete rest.expires; return rest;
}

export async function createSupabaseServerClient(opts: { remember?: boolean } = {}) {
  const cookieStore = await cookies();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  const remember = opts.remember ?? cookieStore.get(REMEMBER_COOKIE)?.value !== '0';
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: (values) => values.forEach(({ name, value, options }) => { try { cookieStore.set(name, value, sessionCookieOptions(options, remember)); } catch { /* Server Component: no puede escribir cookies */ } }) },
  });
}
