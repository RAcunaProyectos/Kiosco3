import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/supabase/server';

const schema = z.object({
  currentPassword: z.string().min(1, 'Escribí tu contraseña actual.'),
  newPassword: z.string().min(8, 'La contraseña nueva debe tener al menos 8 caracteres.').max(72, 'La contraseña es demasiado larga.'),
}).refine((v) => v.currentPassword !== v.newPassword, { message: 'La contraseña nueva tiene que ser distinta de la actual.' });

/** Cambio de contraseña del propio usuario: pide la actual y cierra la sesión en los demás equipos. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'El cambio de contraseña requiere la versión en la nube.' }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: 'La sesión expiró. Volvé a ingresar.' }, { status: 401 });
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.currentPassword });
  if (wrong) return NextResponse.json({ error: 'La contraseña actual no es correcta.' }, { status: 400 });
  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) return NextResponse.json({ error: /weak|pwned|leaked/i.test(error.message) ? 'Esa contraseña es muy fácil de adivinar. Elegí otra.' : 'No se pudo cambiar la contraseña.' }, { status: 400 });
  await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
