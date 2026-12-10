import { NextResponse } from 'next/server';
import { isCloudConfigured } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ ok: true, service: 'kioscoos-web', mode: isCloudConfigured() ? 'cloud' : 'development-local', timestamp: new Date().toISOString() });
}
