import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getTenantContext, TenantError } from '@/lib/tenant';

const schema = z.object({ businessName: z.string().trim().min(2), legalName: z.string().trim().optional(), kioskName: z.string().trim().min(2), address: z.string().trim().optional() });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Completá el nombre del negocio y del kiosco.' }, { status: 400 });
  try {
    const tenant = await getTenantContext();
    if (tenant) {
      if (tenant.role !== 'owner') return NextResponse.json({ error: 'Solo el dueño puede completar la configuración inicial.' }, { status: 403 });
      const organization = await tenant.supabase.from('organizations').update({ name: parsed.data.businessName, legal_name: parsed.data.legalName || null }).eq('id', tenant.organizationId);
      if (organization.error) return NextResponse.json({ error: 'No se pudo guardar la organización.' }, { status: 500 });
      const location = await tenant.supabase.from('locations').update({ name: parsed.data.kioskName, address: parsed.data.address || null }).eq('id', tenant.locationId).eq('organization_id', tenant.organizationId);
      if (location.error) return NextResponse.json({ error: 'No se pudo guardar el kiosco.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudo completar la configuración.' }, { status: 500 }); }
}
