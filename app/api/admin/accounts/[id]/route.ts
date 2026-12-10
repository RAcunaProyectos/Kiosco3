import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/account';
import { accountActionSchema, updateAccount } from '@/lib/admin-accounts';
import { adminError } from '@/lib/admin-route';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, userId } = await requirePlatformAdmin();
    const parsed = accountActionSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' }, { status: 400 });
    return NextResponse.json(await updateAccount(admin, (await params).id, parsed.data, userId));
  } catch (error) { return adminError(error); }
}
