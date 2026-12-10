import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getTenantContext, TenantError } from '@/lib/tenant';
import { recordCustomerPayment } from '@/lib/local-store';

const schema = z.object({ customerId: z.string().min(1), amount: z.coerce.number().finite().positive() });

export async function POST(request: Request) { const parsed = schema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: 'Ingresá un importe válido.' }, { status: 400 }); try { const tenant = await getTenantContext(); if (tenant) { const { data, error } = await tenant.supabase.rpc('record_customer_payment', { target_org: tenant.organizationId, target_customer: parsed.data.customerId, payment_amount: parsed.data.amount }); if (error) return NextResponse.json({ error: error.message.includes('exceeds') ? 'El importe supera el saldo pendiente.' : 'No se pudo registrar el cobro.' }, { status: error.message.includes('authorized') ? 403 : 409 }); return NextResponse.json({ id: data }, { status: 201 }); } return NextResponse.json({ id: recordCustomerPayment({ customerId: Number(parsed.data.customerId), amount: parsed.data.amount }) }, { status: 201 }); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo registrar el cobro.' }, { status: 409 }); } }
