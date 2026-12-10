import { NextResponse } from 'next/server';
import { getCloudSummary } from '@/lib/cloud-store';
import { getTenantContext, TenantError, ownerOnlyError } from '@/lib/tenant';
import { getSummaryByRange } from '@/lib/local-store';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const url = new URL(request.url);
  const today = new Date().toISOString().slice(0, 10);
  const from = url.searchParams.get('from') || today;
  const to = url.searchParams.get('to') || today;
  if (from > to) return NextResponse.json({ error: 'El rango de fechas no es válido.' }, { status: 400 });
  try { const tenant = await getTenantContext(); const denied = ownerOnlyError(tenant); if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status }); return NextResponse.json(tenant ? await getCloudSummary(tenant, from, to) : getSummaryByRange(from, to)); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudo cargar el resumen.' }, { status: 500 }); }
}
