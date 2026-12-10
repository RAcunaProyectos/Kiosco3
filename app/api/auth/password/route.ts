import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/supabase/server';

const schema = z.object({ password: z.string().min(8) });
export async function POST(request: Request) { const parsed = schema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: 'La contraseña debe tener al menos 8 caracteres.' }, { status: 400 }); const supabase = await createSupabaseServerClient(); if (!supabase) return NextResponse.json({ error: 'La recuperación de contraseña requiere Supabase.' }, { status: 503 }); const { error } = await supabase.auth.updateUser({ password: parsed.data.password }); if (error) return NextResponse.json({ error: 'No se pudo actualizar la contraseña.' }, { status: 409 }); return NextResponse.json({ ok: true }); }
