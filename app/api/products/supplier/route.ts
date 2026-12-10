import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assignCloudSupplier } from '@/lib/cloud-store';
import { assignLocalSupplier } from '@/lib/local-store';
import { getTenantContext, TenantError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

const schema = z.object({ scope: z.enum(['barcode', 'brand']), values: z.array(z.string().trim().min(1)).min(1, 'Indicá los productos.').max(5000), supplierId: z.string().trim().nullable() });

/** Asigna (o quita, con supplierId null) el proveedor de los productos indicados por código o marca. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' }, { status: 400 });
  try {
    const tenant = await getTenantContext();
    if (tenant) {
      if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para editar productos.' }, { status: 403 });
      return NextResponse.json(await assignCloudSupplier(tenant, parsed.data));
    }
    return NextResponse.json(assignLocalSupplier(parsed.data));
  } catch (error) {
    if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: error instanceof Error && !('code' in error) ? error.message : 'No se pudo asignar el proveedor.' }, { status: 409 });
  }
}
