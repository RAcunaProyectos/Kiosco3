import { NextResponse } from 'next/server';

/** El alta pública está cerrada: las cuentas las crea el administrador desde su panel. */
export async function POST() {
  return NextResponse.json({ error: 'Las cuentas las crea el administrador. Pedí tu acceso.' }, { status: 403 });
}
