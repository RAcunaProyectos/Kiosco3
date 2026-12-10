import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/account';
import { createAccount, createAccountSchema, listAccounts } from '@/lib/admin-accounts';
import { adminError } from '@/lib/admin-route';

export const dynamic = 'force-dynamic';

export async function GET() {
  try { const { admin } = await requirePlatformAdmin(); return NextResponse.json({ rows: await listAccounts(admin) }); } catch (error) { return adminError(error); }
}

export async function POST(request: Request) {
  try {
    const { admin, userId } = await requirePlatformAdmin();
    const parsed = createAccountSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' }, { status: 400 });
    return NextResponse.json(await createAccount(admin, parsed.data, userId));
  } catch (error) { return adminError(error); }
}
