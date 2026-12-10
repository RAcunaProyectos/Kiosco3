import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/account';
import { updateUser, userActionSchema } from '@/lib/admin-accounts';
import { adminError } from '@/lib/admin-route';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, userId } = await requirePlatformAdmin();
    const parsed = userActionSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: 'Acción inválida.' }, { status: 400 });
    return NextResponse.json(await updateUser(admin, (await params).id, parsed.data.action, userId));
  } catch (error) { return adminError(error); }
}
