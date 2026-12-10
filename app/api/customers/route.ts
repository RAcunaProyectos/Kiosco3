import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCloudCustomers } from '@/lib/cloud-store';
import { getTenantContext, TenantError } from '@/lib/tenant';
import { createCustomer, getCustomers } from '@/lib/local-store';

export const dynamic = 'force-dynamic';
const schema = z.object({ name: z.string().trim().min(1) });

export async function GET() { try { const tenant = await getTenantContext(); return NextResponse.json({ rows: tenant ? await getCloudCustomers(tenant) : getCustomers() }); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudieron cargar los clientes.' }, { status: 500 }); } }
export async function POST(request: Request) { const parsed = schema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: 'Ingresá un nombre.' }, { status: 400 }); try { const tenant = await getTenantContext(); if (tenant) { if (!['owner', 'manager', 'cashier'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para crear clientes.' }, { status: 403 }); const { data, error } = await tenant.supabase.from('customers').insert({ organization_id: tenant.organizationId, name: parsed.data.name }).select('id').single(); if (error) return NextResponse.json({ error: 'No se pudo guardar el cliente.' }, { status: 409 }); return NextResponse.json({ id: data.id }, { status: 201 }); } return NextResponse.json({ id: createCustomer(parsed.data) }, { status: 201 }); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo guardar.' }, { status: 409 }); } }
