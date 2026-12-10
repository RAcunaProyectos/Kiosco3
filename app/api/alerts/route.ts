import { NextResponse } from 'next/server';
import { getCloudAlerts } from '@/lib/cloud-store';
import { getLocalAlerts } from '@/lib/local-store';
import { getTenantContext, TenantError, ownerOnlyError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

/** Productos por debajo del stock mínimo y lotes vencidos o que vencen en los próximos 30 días. */
export async function GET() {
  try { const tenant = await getTenantContext(); const denied = ownerOnlyError(tenant); if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status }); return NextResponse.json(tenant ? await getCloudAlerts(tenant) : getLocalAlerts()); }
  catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudieron cargar las alertas.' }, { status: 500 }); }
}
