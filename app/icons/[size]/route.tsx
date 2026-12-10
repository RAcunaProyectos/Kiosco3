import { ImageResponse } from 'next/og';
import { AppIconArt } from '@/components/app-icon';

const sizes: Record<string, { size: number; maskable: boolean }> = { '192': { size: 192, maskable: false }, '512': { size: 512, maskable: false }, 'maskable-512': { size: 512, maskable: true } };

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const config = sizes[(await params).size];
  if (!config) return new Response('Not found', { status: 404 });
  return new ImageResponse(<AppIconArt size={config.size} maskable={config.maskable} />, { width: config.size, height: config.size, headers: { 'Cache-Control': 'public, max-age=604800, immutable' } });
}
