'use client';

import { useState } from 'react';
import { Percent, Truck } from 'lucide-react';
import { formatARS } from '@/lib/domain';
import { ScanButton } from '@/components/barcode-scanner';
import { parseBarcodes, type PriceChange, type PriceField, type PriceMode, type PriceScope } from '@/lib/pricing';

type Supplier = { id: string | number; name: string };
type Preview = { count: number; items: PriceChange[] };

const scopeLabels: Record<PriceScope, string> = { barcode: 'Código de barras', brand: 'Marca', supplier: 'Proveedor', all: 'Todos' };
const quickPercents = [1, 2, 3, 5, 10];
const roundOptions = [{ value: 0, label: 'Sin redondeo' }, { value: 1, label: 'Al peso ($1)' }, { value: 10, label: 'A $10' }, { value: 50, label: 'A $50' }, { value: 100, label: 'A $100' }];

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return <div role="radiogroup" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{options.map((option) => <button type="button" role="radio" aria-checked={value === option.value} key={option.value} onClick={() => onChange(option.value)} className={'btn ' + (value === option.value ? 'btn-primary' : 'btn-secondary')} style={{ padding: '7px 12px', fontSize: 13 }}>{option.label}</button>)}</div>;
}

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}

export function PriceTools({ brands, suppliers }: { brands: string[]; suppliers: Supplier[] }) {
  const [open, setOpen] = useState<'prices' | 'supplier' | null>(null);
  return <>
    <button className="btn btn-secondary" onClick={() => setOpen('supplier')}><Truck size={15} /> Asignar proveedor</button>
    <button className="btn btn-secondary" onClick={() => setOpen('prices')}><Percent size={15} /> Actualizar precios</button>
    {open === 'prices' && <PriceModal brands={brands} suppliers={suppliers} onClose={() => setOpen(null)} />}
    {open === 'supplier' && <SupplierModal brands={brands} suppliers={suppliers} onClose={() => setOpen(null)} />}
  </>;
}

function Modal({ title, subtitle, onClose, children, wide }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}><div className="modal-card" style={wide ? { width: 'min(680px,100%)' } : undefined}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}><div><h2>{title}</h2><p className="panel-subtitle">{subtitle}</p></div><button className="btn btn-ghost" onClick={onClose}>Cerrar</button></div>{children}</div></div>;
}

function TargetFields({ scope, barcodes, setBarcodes, brand, setBrand, supplierId, setSupplierId, brands, suppliers }: { scope: PriceScope; barcodes: string; setBarcodes: (v: string) => void; brand: string; setBrand: (v: string) => void; supplierId: string; setSupplierId: (v: string) => void; brands: string[]; suppliers: Supplier[] }) {
  if (scope === 'barcode') return <div className="field"><label htmlFor="pt-barcodes" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>Códigos de barras <ScanButton continuous label="Escanear" title="Escanear códigos con la cámara" onCode={(code) => setBarcodes(barcodes.trim() ? `${barcodes.trim()}\n${code}` : code)} /></label><textarea id="pt-barcodes" value={barcodes} onChange={(e) => setBarcodes(e.target.value)} rows={3} placeholder="Escaneá o pegá uno o varios códigos (separados por espacio, coma o renglón)" style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 10, padding: '11px 12px', font: 'inherit', resize: 'vertical' }} />{parseBarcodes(barcodes).length > 1 && <small style={{ color: 'var(--muted)' }}>{parseBarcodes(barcodes).length} códigos</small>}</div>;
  if (scope === 'brand') return <div className="field"><label htmlFor="pt-brand">Marca</label>{brands.length ? <select id="pt-brand" value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">Elegí una marca…</option>{brands.map((b) => <option key={b} value={b}>{b}</option>)}</select> : <small style={{ color: 'var(--muted)' }}>Tus productos todavía no tienen marca cargada.</small>}</div>;
  if (scope === 'supplier') return <div className="field"><label htmlFor="pt-supplier">Proveedor</label>{suppliers.length ? <select id="pt-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">Elegí un proveedor…</option>{suppliers.map((s) => <option key={s.id} value={String(s.id)}>{s.name}</option>)}</select> : <small style={{ color: 'var(--muted)' }}>Todavía no hay proveedores. Creálos en <a href="/app/proveedores">Proveedores</a> y vinculalos con “Asignar proveedor”.</small>}</div>;
  return <p className="panel-subtitle" style={{ margin: '14px 0' }}>Se van a cambiar <strong>todos</strong> los productos activos del catálogo.</p>;
}

function PriceModal({ brands, suppliers, onClose }: { brands: string[]; suppliers: Supplier[]; onClose: () => void }) {
  const [scope, setScope] = useState<PriceScope>('barcode');
  const [barcodes, setBarcodes] = useState(''); const [brand, setBrand] = useState(''); const [supplierId, setSupplierId] = useState('');
  const [mode, setMode] = useState<PriceMode>('percent');
  const [field, setField] = useState<PriceField>('price');
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const [amount, setAmount] = useState(''); const [roundTo, setRoundTo] = useState(0);
  const [preview, setPreview] = useState<Preview | null>(null); const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const effectiveMode: PriceMode = scope !== 'barcode' && mode === 'fixed' ? 'percent' : mode;
  const effectiveField: PriceField = effectiveMode === 'margin' ? 'price' : effectiveMode === 'fixed' && field === 'both' ? 'price' : field;
  const touchesPrice = effectiveField !== 'cost';
  const showCost = effectiveMode === 'margin' || effectiveField !== 'price';
  const reset = () => { setPreview(null); setMessage(null); };
  const change = <T,>(setter: (v: T) => void) => (value: T) => { setter(value); reset(); };

  function payload(isPreview: boolean) {
    const number = Number(amount.replace(',', '.'));
    return { scope, values: scope === 'barcode' ? parseBarcodes(barcodes) : scope === 'brand' && brand ? [brand] : [], supplierId: scope === 'supplier' ? supplierId : undefined, mode: effectiveMode, field: effectiveField, amount: effectiveMode === 'percent' && direction === 'down' ? -number : number, roundTo: touchesPrice && effectiveMode !== 'fixed' ? roundTo : 0, preview: isPreview };
  }
  async function run(isPreview: boolean) {
    if (!amount.trim() || !Number.isFinite(Number(amount.replace(',', '.')))) { setMessage({ ok: false, text: effectiveMode === 'fixed' ? 'Ingresá el valor nuevo.' : effectiveMode === 'margin' ? 'Ingresá el margen.' : 'Ingresá el porcentaje.' }); return; }
    setBusy(true); setMessage(null);
    try {
      const result = await postJson('/api/products/prices', payload(isPreview));
      if (isPreview) { setPreview(result); if (!result.count) setMessage({ ok: false, text: effectiveMode === 'margin' || effectiveField === 'cost' ? 'Ningún producto coincide o no tienen costo cargado.' : 'Ningún producto coincide con ese filtro.' }); }
      else { setPreview(null); setMessage({ ok: true, text: `Listo: ${result.count} ${result.count === 1 ? 'producto actualizado' : 'productos actualizados'}.` }); setTimeout(() => window.location.reload(), 1200); }
    } catch (error) { setMessage({ ok: false, text: error instanceof Error ? error.message : 'Error' }); }
    setBusy(false);
  }

  const modeOptions: { value: PriceMode; label: string }[] = [{ value: 'percent', label: 'Subir o bajar %' }, { value: 'margin', label: 'Precio según margen' }, ...(scope === 'barcode' ? [{ value: 'fixed' as PriceMode, label: 'Valor exacto' }] : [])];
  return <Modal title="Actualizar precios" subtitle="Elegí qué productos cambiar y cómo. Primero vas a ver los cambios antes de aplicarlos." onClose={onClose} wide>
    <div className="field"><label>Productos</label><Segmented value={scope} onChange={change(setScope)} options={(Object.keys(scopeLabels) as PriceScope[]).map((value) => ({ value, label: scopeLabels[value] }))} /></div>
    <TargetFields scope={scope} barcodes={barcodes} setBarcodes={change(setBarcodes)} brand={brand} setBrand={change(setBrand)} supplierId={supplierId} setSupplierId={change(setSupplierId)} brands={brands} suppliers={suppliers} />
    <div className="field"><label>Qué hacer</label><Segmented value={effectiveMode} onChange={change(setMode)} options={modeOptions} /></div>
    {effectiveMode === 'percent' && <div className="field"><label>Aplicar a</label><Segmented value={effectiveField} onChange={change(setField)} options={[{ value: 'price', label: 'Precio de venta' }, { value: 'cost', label: 'Costo' }, { value: 'both', label: 'Costo y precio' }]} />{effectiveField === 'both' && <small style={{ color: 'var(--muted)' }}>Ideal cuando el proveedor te sube: aumenta el costo y el precio en el mismo %, así mantenés tu margen.</small>}{effectiveField === 'cost' && <small style={{ color: 'var(--muted)' }}>Solo cambia el costo (el precio de venta queda igual). Se omiten los productos sin costo.</small>}</div>}
    {effectiveMode === 'fixed' && <div className="field"><label>Valor de</label><Segmented value={effectiveField} onChange={change(setField)} options={[{ value: 'price', label: 'Precio de venta' }, { value: 'cost', label: 'Costo' }]} /></div>}
    {effectiveMode === 'percent' && <div className="field"><label htmlFor="pt-amount">Porcentaje</label><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><Segmented value={direction} onChange={change(setDirection)} options={[{ value: 'up', label: 'Subir' }, { value: 'down', label: 'Bajar' }]} /><div style={{ position: 'relative', flex: '1 1 120px' }}><input id="pt-amount" inputMode="decimal" value={amount} onChange={(e) => change(setAmount)(e.target.value)} placeholder="Ej: 3,5" style={{ paddingRight: 30 }} /><span style={{ position: 'absolute', right: 12, top: 11, color: 'var(--muted)' }}>%</span></div></div><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>{quickPercents.map((p) => <button type="button" key={p} className="btn btn-ghost" style={{ padding: '4px 10px', fontSize: 12, border: '1px solid var(--line)' }} onClick={() => change(setAmount)(String(p))}>{direction === 'up' ? '+' : '−'}{p}%</button>)}</div></div>}
    {effectiveMode === 'margin' && <div className="field"><label htmlFor="pt-margin">Margen de ganancia sobre el costo</label><div style={{ position: 'relative' }}><input id="pt-margin" inputMode="decimal" value={amount} onChange={(e) => change(setAmount)(e.target.value)} placeholder="Ej: 40" style={{ paddingRight: 30 }} /><span style={{ position: 'absolute', right: 12, top: 11, color: 'var(--muted)' }}>%</span></div><small style={{ color: 'var(--muted)' }}>Precio = costo + este %. Ej: costo $1.000 con 40% → $1.400. Solo productos con costo cargado.</small></div>}
    {effectiveMode === 'fixed' && <div className="field"><label htmlFor="pt-fixed">{effectiveField === 'cost' ? 'Costo nuevo' : 'Precio nuevo'}</label><input id="pt-fixed" inputMode="decimal" value={amount} onChange={(e) => change(setAmount)(e.target.value)} placeholder="Ej: 1500" /></div>}
    {touchesPrice && effectiveMode !== 'fixed' && <div className="field"><label htmlFor="pt-round">Redondear precio hacia arriba</label><select id="pt-round" value={roundTo} onChange={(e) => change(setRoundTo)(Number(e.target.value))}>{roundOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>}

    {message && <p role="status" style={{ fontSize: 13, color: message.ok ? 'var(--accent-dark)' : 'var(--danger)' }}>{message.text}</p>}

    {preview && preview.count > 0 && <div style={{ margin: '8px 0 14px' }}>
      <p style={{ fontSize: 13, margin: '0 0 8px' }}><strong>{preview.count}</strong> {preview.count === 1 ? 'producto va a cambiar' : 'productos van a cambiar'}{preview.count > preview.items.length ? ` (se muestran los primeros ${preview.items.length})` : ''}:</p>
      <div style={{ maxHeight: 260, overflow: 'auto', border: '1px solid var(--line)', borderRadius: 10 }}><table className="data-table" style={{ margin: 0 }}><thead><tr><th>Producto</th>{showCost && <th>Costo</th>}<th>Precio</th><th>Diferencia</th></tr></thead><tbody>{preview.items.map((item) => { const priceDiff = item.new_price - item.old_price; const costDiff = Number(item.new_cost ?? 0) - Number(item.old_cost ?? 0); const diff = effectiveField === 'cost' ? costDiff : priceDiff; return <tr key={String(item.id)}><td>{item.name}{item.barcode ? <small style={{ display: 'block', color: 'var(--muted)' }}>{item.barcode}</small> : null}</td>{showCost && <td>{item.old_cost === null || item.old_cost === undefined ? '—' : formatARS(item.old_cost)}{item.new_cost !== item.old_cost && item.new_cost !== null && item.new_cost !== undefined ? <> → <strong>{formatARS(item.new_cost)}</strong></> : null}</td>}<td>{formatARS(item.old_price)}{item.new_price !== item.old_price ? <> → <strong>{formatARS(item.new_price)}</strong></> : null}</td><td style={{ color: diff > 0 ? '#b74141' : diff < 0 ? '#18845f' : 'var(--muted)' }}>{diff > 0 ? '+' : diff < 0 ? '−' : ''}{formatARS(Math.abs(diff))}</td></tr>; })}</tbody></table></div>
    </div>}

    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
      <button className="btn btn-secondary" disabled={busy} onClick={() => void run(true)}>{busy && !preview ? 'Calculando…' : 'Ver cambios'}</button>
      <button className="btn btn-primary" disabled={busy || !preview || !preview.count} onClick={() => void run(false)}>{busy && preview ? 'Aplicando…' : preview?.count ? `Aplicar a ${preview.count} ${preview.count === 1 ? 'producto' : 'productos'}` : 'Aplicar'}</button>
    </div>
  </Modal>;
}

function SupplierModal({ brands, suppliers, onClose }: { brands: string[]; suppliers: Supplier[]; onClose: () => void }) {
  const [scope, setScope] = useState<'barcode' | 'brand'>('brand');
  const [barcodes, setBarcodes] = useState(''); const [brand, setBrand] = useState(''); const [supplierId, setSupplierId] = useState('');
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit() {
    const values = scope === 'barcode' ? parseBarcodes(barcodes) : brand ? [brand] : [];
    if (!values.length) { setMessage({ ok: false, text: scope === 'barcode' ? 'Ingresá al menos un código.' : 'Elegí una marca.' }); return; }
    if (!supplierId) { setMessage({ ok: false, text: 'Elegí un proveedor.' }); return; }
    setBusy(true); setMessage(null);
    try { const result = await postJson('/api/products/supplier', { scope, values, supplierId: supplierId === 'none' ? null : supplierId }); setMessage({ ok: result.count > 0, text: result.count ? `Listo: ${result.count} ${result.count === 1 ? 'producto actualizado' : 'productos actualizados'}.` : 'Ningún producto coincide.' }); if (result.count) setTimeout(() => window.location.reload(), 1200); }
    catch (error) { setMessage({ ok: false, text: error instanceof Error ? error.message : 'Error' }); }
    setBusy(false);
  }
  return <Modal title="Asignar proveedor" subtitle="Vinculá productos con su proveedor para después poder cambiarles el precio todos juntos." onClose={onClose}>
    {!suppliers.length ? <p className="panel-subtitle" style={{ margin: '14px 0' }}>Todavía no hay proveedores. Creálos primero en <a href="/app/proveedores">Proveedores</a>.</p> : <>
      <div className="field"><label>Elegir productos por</label><Segmented value={scope} onChange={(v) => { setScope(v); setMessage(null); }} options={[{ value: 'brand', label: 'Marca' }, { value: 'barcode', label: 'Código de barras' }]} /></div>
      <TargetFields scope={scope} barcodes={barcodes} setBarcodes={setBarcodes} brand={brand} setBrand={setBrand} supplierId="" setSupplierId={() => undefined} brands={brands} suppliers={suppliers} />
      <div className="field"><label htmlFor="sm-supplier">Proveedor</label><select id="sm-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">Elegí un proveedor…</option>{suppliers.map((s) => <option key={s.id} value={String(s.id)}>{s.name}</option>)}<option value="none">— Quitar proveedor —</option></select></div>
      {message && <p role="status" style={{ fontSize: 13, color: message.ok ? 'var(--accent-dark)' : 'var(--danger)' }}>{message.text}</p>}
      <button className="btn btn-primary" style={{ width: '100%' }} disabled={busy} onClick={() => void submit()}>{busy ? 'Guardando…' : 'Guardar'}</button>
    </>}
  </Modal>;
}
