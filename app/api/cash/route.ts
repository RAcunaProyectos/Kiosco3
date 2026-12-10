import { NextResponse } from 'next/server';
import { getCloudCash } from '@/lib/cloud-store';
import { getTenantContext, TenantError } from '@/lib/tenant';
import { closeCash, getCashSummary } from '@/lib/local-store';

export const dynamic = 'force-dynamic';
export async function GET() { try { const tenant = await getTenantContext(); return NextResponse.json(tenant ? await getCloudCash(tenant) : getCashSummary()); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudo cargar la caja.' }, { status: 500 }); } }
export async function POST() { try { const tenant = await getTenantContext(); if (tenant) { const { data, error } = await tenant.supabase.rpc('close_cash_session', { target_org: tenant.organizationId, target_location: tenant.locationId }); if (error) return NextResponse.json({ error: error.message.includes('authorized') ? 'No tenés permisos para cerrar la caja.' : 'No se pudo cerrar la caja.' }, { status: error.message.includes('authorized') ? 403 : 409 }); return NextResponse.json(data, { status: 201 }); } return NextResponse.json(closeCash(), { status: 201 }); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo cerrar la caja.' }, { status: 409 }); } }
