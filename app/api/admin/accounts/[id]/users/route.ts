import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/account';
import { addUser, addUserSchema } from '@/lib/admin-accounts';
import { adminError } from '@/lib/admin-route';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin } = await requirePlatformAdmin();
    const parsed = addUserSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' }, { status: 400 });
    return NextResponse.json(await addUser(admin, (await params).id, parsed.data));
  } catch (error) { return adminError(error); }
}
