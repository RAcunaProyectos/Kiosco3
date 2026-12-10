import { NextResponse } from 'next/server';
import { registerActionSchema } from '@/lib/cash';
import { getCloudRegisters, manageCloudRegister } from '@/lib/cloud-store';
import { getTenantContext, ownerOnlyError, TenantError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

/** Cajas de la sucursal: cualquier usuario las lista para elegir en qué caja está su equipo. */
export async function GET() {
  try {
    const tenant = await getTenantContext();
    return NextResponse.json({ rows: tenant ? await getCloudRegisters(tenant) : [{ id: 'local', name: 'Caja 1' }] });
  } catch (error) {
    if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: 'No se pudieron cargar las cajas.' }, { status: 500 });
  }
}

const messages: Record<string, string> = {
  'duplicate name': 'Ya hay una caja con ese nombre.', 'register open': 'Cerrá esa caja antes de eliminarla.', 'last register': 'Tiene que quedar al menos una caja.',
  'too many registers': 'Llegaste al máximo de 20 cajas.', 'invalid register': 'Esa caja no existe.', 'invalid name': 'Poné un nombre.', authorized: 'Solo el dueño puede administrar las cajas.',
};

/** Agregar, renombrar o eliminar una caja (solo dueño). */
export async function POST(request: Request) {
  const parsed = registerActionSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' }, { status: 400 });
  try {
    const tenant = await getTenantContext();
    if (!tenant) return NextResponse.json({ error: 'Las cajas múltiples funcionan en la versión en la nube.' }, { status: 400 });
    if (ownerOnlyError(tenant)) return NextResponse.json({ error: 'Solo el dueño puede administrar las cajas.' }, { status: 403 });
    const input = parsed.data;
    const id = await manageCloudRegister(tenant, input.action, 'id' in input ? input.id : undefined, 'name' in input ? input.name : undefined);
    return NextResponse.json({ id });
  } catch (error) {
    if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = String((error as { message?: string })?.message || '');
    const key = Object.keys(messages).find((k) => message.includes(k));
    return NextResponse.json({ error: key ? messages[key] : 'No se pudo actualizar la caja.' }, { status: key === 'authorized' ? 403 : 409 });
  }
}
