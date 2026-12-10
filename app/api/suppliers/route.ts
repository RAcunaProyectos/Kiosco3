import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCloudSuppliers } from '@/lib/cloud-store';
import { getTenantContext, TenantError } from '@/lib/tenant';
import { createSupplier, getSuppliers } from '@/lib/local-store';

export const dynamic = 'force-dynamic';
const schema = z.object({ name: z.string().trim().min(1), phone: z.string().trim().optional() });

export async function GET() { try { const tenant = await getTenantContext(); return NextResponse.json({ rows: tenant ? await getCloudSuppliers(tenant) : getSuppliers() }); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudieron cargar los proveedores.' }, { status: 500 }); } }
export async function POST(request: Request) { const parsed = schema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: 'Ingresá un nombre.' }, { status: 400 }); try { const tenant = await getTenantContext(); if (tenant) { if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para crear proveedores.' }, { status: 403 }); const { data, error } = await tenant.supabase.from('suppliers').insert({ organization_id: tenant.organizationId, name: parsed.data.name, phone: parsed.data.phone || null }).select('id').single(); if (error) return NextResponse.json({ error: error.code === '23505' ? 'Ya existe ese proveedor.' : 'No se pudo guardar el proveedor.' }, { status: error.code === '23505' ? 409 : 500 }); return NextResponse.json({ id: data.id }, { status: 201 }); } return NextResponse.json({ id: createSupplier(parsed.data) }, { status: 201 }); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo guardar.' }, { status: 409 }); } }
