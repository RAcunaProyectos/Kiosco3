import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/supabase/server';

export async function GET(request: Request) { const url = new URL(request.url); const code = url.searchParams.get('code'); const next = url.searchParams.get('next') || '/app/onboarding'; const supabase = await createSupabaseServerClient(); if (supabase && code) { const { error } = await supabase.auth.exchangeCodeForSession(code); if (error) return NextResponse.redirect(new URL('/login?error=verification', url)); } return NextResponse.redirect(new URL(next, url)); }
