'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Search, Upload } from 'lucide-react';
import { formatPresentation } from '@/lib/domain';

type Row = Record<string, string | number>;
type Field = { name: string; label: string; type?: string; required?: boolean; options?: { value: string; label: string }[]; searchEndpoint?: string };

export function TablePage({ title, subtitle, action = 'Nuevo registro', columns, rows, searchPlaceholder = 'Buscar…', empty = 'No hay registros para mostrar.', createEndpoint, createFields = [], exportCsv = false, importCsvEndpoint, remoteSearchEndpoint, extraActions }: { title: string; subtitle: string; action?: string; columns: { key: string; label: string }[]; rows: Row[]; searchPlaceholder?: string; empty?: string; createEndpoint?: string; createFields?: Field[]; exportCsv?: boolean; importCsvEndpoint?: string; remoteSearchEndpoint?: string; extraActions?: React.ReactNode }) {
  const [query, setQuery] = useState(''); const [remoteRows, setRemoteRows] = useState<Row[]>(rows);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [status, setStatus] = useState('all');
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (!remoteSearchEndpoint || !query.trim()) { setRemoteRows(rows); return; } void fetch(`${remoteSearchEndpoint}?q=${encodeURIComponent(query)}&pageSize=25`).then((response) => response.json()).then((data) => setRemoteRows((data.rows || []).map((row: Row) => ({ ...row, barcode: row.barcode || '—', brand: row.brand || '—', supplier: row.supplier || '—', presentation: formatPresentation(row.measure, row.unit == null ? undefined : String(row.unit)) || '—', price: Number(row.price || 0), stock: `${Number(row.stock || 0)} u.`, status: 'Activo' })))).catch(() => setRemoteRows([])); }, [rows, query, remoteSearchEndpoint]);
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return remoteRows.filter((row) => {
      const matchesQuery = !normalizedQuery || Object.values(row).some((value) => String(value).toLocaleLowerCase().includes(normalizedQuery));
      return matchesQuery && (status === 'all' || String(row.status) === status);
    });
  }, [remoteRows, query, status]);
  function download() {
    const csv = [columns.map((column) => column.label).join(','), ...filtered.map((row) => columns.map((column) => JSON.stringify(row[column.key] ?? '')).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${title.toLowerCase().replaceAll(' ', '-')}.csv`; link.click(); URL.revokeObjectURL(url);
  }
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!createEndpoint) return;
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch(createEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (response.ok) { setMessage('Guardado correctamente.'); setTimeout(() => window.location.reload(), 500); }
    else { const body = await response.json().catch(() => ({})); setMessage(body.error || 'No se pudo guardar.'); }
  }
  async function importCsv(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file || !importCsvEndpoint) return;
    setImporting(true); setMessage(''); const form = new FormData(); form.append('file', file); const response = await fetch(importCsvEndpoint, { method: 'POST', body: form }); const body = await response.json().catch(() => ({})); setImporting(false);
    if (response.ok) { setMessage(`CSV cargado: ${body.created || 0} nuevos, ${body.updated || 0} actualizados.`); setTimeout(() => window.location.reload(), 900); } else setMessage(body.error || 'No se pudo importar el CSV.');
  }
  return <>
    <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div><div className="actions" style={{ marginTop: 0 }}>{exportCsv && <button className="btn btn-secondary" onClick={download}><Download size={15} /> Exportar CSV</button>}{importCsvEndpoint && <label className="btn btn-secondary"><Upload size={15} /> {importing ? 'Importando…' : 'Importar CSV'}<input type="file" accept=".csv,text/csv" onChange={(event) => void importCsv(event)} hidden disabled={importing} /></label>}{extraActions}{createEndpoint && <button className="btn btn-primary" onClick={() => { setMessage(''); setOpen(true); }}><Plus size={16} /> {action}</button>}</div></div>{message && !open && <p role="status" style={{ color: message.startsWith('CSV cargado') ? 'var(--accent-dark)' : 'var(--danger)', fontSize: 13 }}>{message}</p>}
    <section className="panel"><div className="filter-row"><div style={{ position: 'relative', flex: '1 1 240px' }}><Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--muted)' }} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} style={{ width: '100%', paddingLeft: 36 }} /></div><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">Todos los estados</option><option value="Activo">Activo</option><option value="Bajo mínimo">Bajo mínimo</option><option value="Pendiente">Pendiente</option></select></div><div style={{ overflowX: 'auto' }}><table className="data-table"><thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead><tbody>{filtered.map((row, index) => <tr key={String(row.id || index)}>{columns.map((column) => <td key={column.key}>{column.key === 'status' ? <span className={'badge ' + (row[column.key] === 'Activo' || row[column.key] === 'Completada' ? 'badge-green' : row[column.key] === 'Bajo mínimo' || row[column.key] === 'Pendiente' ? 'badge-yellow' : 'badge-red')}>{row[column.key]}</span> : column.key === 'price' || column.key === 'total' || column.key === 'balance' ? <strong>{typeof row[column.key] === 'number' ? new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(row[column.key] as number) : row[column.key]}</strong> : row[column.key]}</td>)}</tr>)}</tbody></table>{!filtered.length && <div className="empty">{empty}</div>}</div><div style={{ marginTop: 16, color: 'var(--muted)', fontSize: 12 }}>Mostrando {filtered.length} de {rows.length} registros</div></section>
    {open && <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal-card"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div><h2>{action}</h2><p className="panel-subtitle">Completá los datos y tocá Guardar.</p></div><button className="btn btn-ghost" onClick={() => setOpen(false)}>Cerrar</button></div><form onSubmit={create}>{createFields.map((field) => <div className="field" key={field.name}><label>{field.label}</label>{field.searchEndpoint ? <ProductSearchField field={field} /> : field.options ? <select name={field.name} required={field.required !== false}><option value="">Seleccionar…</option>{field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : <input name={field.name} type={field.type || 'text'} required={field.required !== false} />}</div>)}{message && <p style={{ fontSize: 13, color: message.startsWith('Guardado') ? 'var(--accent-dark)' : 'var(--danger)' }}>{message}</p>}<button className="btn btn-primary" style={{ width: '100%' }}>Guardar</button></form></div></div>}
  </>;
}

function ProductSearchField({ field }: { field: Field }) {
  const [query, setQuery] = useState(''); const [results, setResults] = useState<{ id: number | string; name: string; barcode?: string; brand?: string; measure?: number; unit?: string }[]>([]); const [selected, setSelected] = useState<{ id: number | string; name: string; barcode?: string } | null>(null);
  function choose(product: { id: number | string; name: string; barcode?: string }) { setSelected(product); setQuery(''); setResults([]); }
  async function search(value: string) { setQuery(value); setSelected(null); if (!value.trim()) { setResults([]); return; } const response = await fetch(`${field.searchEndpoint}?q=${encodeURIComponent(value)}&pageSize=8`); const data = await response.json().catch(() => ({ rows: [] })); setResults(data.rows || []); }
  async function selectOnEnter(event: React.KeyboardEvent<HTMLInputElement>) { if (event.key !== 'Enter' || !query.trim()) return; event.preventDefault(); const exact = results.find((product) => product.barcode?.trim() === query.trim()); if (exact) { choose(exact); return; } const response = await fetch(`${field.searchEndpoint}?q=${encodeURIComponent(query.trim())}&pageSize=8`); const data = await response.json().catch(() => ({ rows: [] })); const rows = data.rows || []; const exactFresh = rows.find((product: { barcode?: string }) => product.barcode?.trim() === query.trim()); if (exactFresh) choose(exactFresh); else if (rows.length === 1) choose(rows[0]); else setResults(rows); }
  return <div style={{ position: 'relative' }}><input value={selected?.name || query} onChange={(event) => void search(event.target.value)} onKeyDown={(event) => void selectOnEnter(event)} placeholder="Código de barras o nombre del producto…" autoComplete="off" required={!selected} />{selected && <><input type="hidden" name={field.name} value={selected.id} /><small style={{ display: 'block', color: 'var(--accent-dark)', marginTop: 5 }}>{selected.barcode ? `Código ${selected.barcode}` : 'Producto seleccionado'}</small></>}{!selected && results.length > 0 && <div className="search-results">{results.map((product) => <button type="button" key={product.id} onClick={() => choose(product)}>{product.name}{product.measure || product.unit ? ` · ${formatPresentation(product.measure, product.unit)}` : ''}{product.brand ? ` · ${product.brand}` : ''}{product.barcode ? ` · ${product.barcode}` : ''}</button>)}</div>}</div>;
}
