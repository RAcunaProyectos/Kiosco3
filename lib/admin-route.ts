import { NextResponse } from 'next/server';
import { TenantError } from '@/lib/tenant';

/** Respuesta de error común para las rutas del panel de admin. */
export function adminError(error: unknown) {
  if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Error inesperado.' }, { status: 400 });
}
