import { NextResponse } from 'next/server';
import { importCloudProducts } from '@/lib/cloud-store';
import { getTenantContext, TenantError } from '@/lib/tenant';
import { importProducts } from '@/lib/local-store';

function parseCsv(text: string) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) return [];
  const delimiter = lines[0].includes(';') ? ';' : ',';
  const split = (line: string) => { const cells: string[] = []; let cell = ''; let quoted = false; for (let i = 0; i < line.length; i++) { const char = line[i]; if (char === '"') { if (quoted && line[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; } else if (char === delimiter && !quoted) { cells.push(cell.trim()); cell = ''; } else cell += char; } cells.push(cell.trim()); return cells; };
  const first = split(lines[0]).map((value) => value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  const hasHeader = first.some((value) => ['nombre', 'producto', 'name', 'codigo', 'codigo_barra', 'barcode', 'ean', 'productos_ean', 'productos_descripcion'].includes(value));
  const headers = hasHeader ? first : ['barcode', 'name', 'brand', 'price']; const start = hasHeader ? 1 : 0;
  const index = (...names: string[]) => headers.findIndex((header) => names.includes(header)); const nameIndex = index('nombre', 'producto', 'name', 'productos_descripcion'); const barcodeIndex = index('codigo', 'codigo_barra', 'barcode', 'ean', 'productos_ean'); const brandIndex = index('marca', 'brand', 'productos_marca'); const priceIndex = index('precio', 'price'); const unitIndex = index('unidad', 'unidad_medida', 'productos_unidad_medida_presentacion'); const measureIndex = index('medida', 'cantidad_presentacion', 'productos_cantidad_presentacion'); const supplierIndex = index('proveedor', 'supplier', 'distribuidor');
  const parsePrice = (value: string) => { const clean = value.trim(); if (!clean) return 0; return clean.includes(',') ? Number(clean.replace(/\./g, '').replace(',', '.')) : Number(clean); };
  return lines.slice(start).map((line) => { const cells = split(line); return { name: nameIndex >= 0 ? cells[nameIndex] || '' : '', barcode: barcodeIndex >= 0 ? cells[barcodeIndex] : '', brand: brandIndex >= 0 ? cells[brandIndex] : '', price: priceIndex >= 0 ? parsePrice(cells[priceIndex] || '') : undefined, unit: unitIndex >= 0 ? cells[unitIndex] : '', measure: measureIndex >= 0 ? parsePrice(cells[measureIndex] || '') : undefined, supplier: supplierIndex >= 0 ? cells[supplierIndex] || '' : '' }; }).filter((row) => row.name.trim());
}

export async function POST(request: Request) { const form = await request.formData(); const file = form.get('file'); if (!(file instanceof File)) return NextResponse.json({ error: 'Seleccioná un archivo CSV.' }, { status: 400 }); try { const rows = parseCsv(await file.text()); if (!rows.length) return NextResponse.json({ error: 'El CSV no contiene filas con nombre de producto.' }, { status: 400 }); const tenant = await getTenantContext(); if (tenant) { if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para importar productos.' }, { status: 403 }); return NextResponse.json(await importCloudProducts(tenant, rows)); } return NextResponse.json(importProducts(rows)); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo importar el CSV.' }, { status: 409 }); } }
