import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/supabase/server';
import { env } from '@/lib/env';

const schema = z.object({ email: z.string().email() });
export async function POST(request: Request) { const parsed = schema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: 'Ingresá un email válido.' }, { status: 400 }); const supabase = await createSupabaseServerClient(); if (supabase) { const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/callback?next=%2Frecuperar%3Frecovery%3D1` }); if (error) return NextResponse.json({ error: 'No se pudo enviar el enlace.' }, { status: 409 }); } return NextResponse.json({ ok: true }); }
