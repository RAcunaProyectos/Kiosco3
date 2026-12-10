'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { formatPresentation } from '@/lib/domain';
import { toProductRow, type ProductRecord } from '@/lib/product-rows';
import { ScanButton } from '@/components/barcode-scanner';

type Row = Record<string, string | number>;
type Field = { name: string; label: string; type?: string; required?: boolean; options?: { value: string; label: string }[]; searchEndpoint?: string; step?: string; hint?: string };

const moneyKeys = new Set(['price', 'total', 'balance', 'cost']);
const greenStatuses = new Set(['Activo', 'Completada']);
const yellowStatuses = new Set(['Bajo mínimo', 'Pendiente', 'Vence pronto']);
const money = (value: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(value);

export function TablePage({ title, subtitle, action = 'Nuevo registro', columns, rows, searchPlaceholder = 'Buscar…', empty = 'No hay registros para mostrar.', createEndpoint, createFields = [], exportCsv = false, importCsvEndpoint, remoteSearchEndpoint, extraActions, editEndpoint, deleteLabel }: { title: string; subtitle: string; action?: string; columns: { key: string; label: string }[]; rows: Row[]; searchPlaceholder?: string; empty?: string; createEndpoint?: string; createFields?: Field[]; exportCsv?: boolean; importCsvEndpoint?: string; remoteSearchEndpoint?: string; extraActions?: React.ReactNode; /** Habilita "Editar": PATCH {editEndpoint}/{id} con los mismos campos del alta, precargados desde row._edit. */ editEndpoint?: string; /** Si se indica, el editor muestra un botón para dar de baja (DELETE {editEndpoint}/{id}). */ deleteLabel?: string }) {
  const [query, setQuery] = useState(''); const [remoteRows, setRemoteRows] = useState<Row[]>(rows);
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState<Row | null>(null);
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [status, setStatus] = useState('all');
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (!remoteSearchEndpoint || !query.trim()) { setRemoteRows(rows); return; } const timer = setTimeout(() => { void fetch(`${remoteSearchEndpoint}?q=${encodeURIComponent(query)}&pageSize=25`).then((response) => response.json()).then((data) => setRemoteRows((data.rows || []).map((row: ProductRecord) => toProductRow(row)))).catch(() => setRemoteRows([])); }, 200); return () => clearTimeout(timer); }, [rows, query, remoteSearchEndpoint]);
  const statuses = useMemo(() => [...new Set(rows.map((row) => String(row.status || '')).filter(Boolean))], [rows]);
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return remoteRows.filter((row) => {
      const matchesQuery = remoteSearchEndpoint || !normalizedQuery || Object.entries(row).some(([key, value]) => !key.startsWith('_') && String(value).toLocaleLowerCase().includes(normalizedQuery));
      return matchesQuery && (status === 'all' || String(row.status) === status);
    });
  }, [remoteRows, query, status, remoteSearchEndpoint]);
  function download() {
    const csv = [columns.map((column) => column.label).join(','), ...filtered.map((row) => columns.map((column) => JSON.stringify(row[column.key] ?? '')).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${title.toLowerCase().replaceAll(' ', '-')}.csv`; link.click(); URL.revokeObjectURL(url);
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const endpoint = editing ? `${editEndpoint}/${editing.id}` : createEndpoint; if (!endpoint) return;
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch(endpoint, { method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (response.ok) { setMessage('Guardado correctamente.'); setTimeout(() => window.location.reload(), 500); }
    else { const body = await response.json().catch(() => ({})); setMessage(body.error || 'No se pudo guardar.'); }
  }
  async function remove() {
    if (!editing || !editEndpoint || !window.confirm(`¿${deleteLabel} "${editing.name}"? Las ventas anteriores se conservan.`)) return;
    const response = await fetch(`${editEndpoint}/${editing.id}`, { method: 'DELETE' });
    if (response.ok) { setMessage('Eliminado.'); setTimeout(() => window.location.reload(), 500); }
    else { const body = await response.json().catch(() => ({})); setMessage(body.error || 'No se pudo eliminar.'); }
  }
  async function importCsv(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file || !importCsvEndpoint) return;
    setImporting(true); setMessage(''); const form = new FormData(); form.append('file', file); const response = await fetch(importCsvEndpoint, { method: 'POST', body: form }); const body = await response.json().catch(() => ({})); setImporting(false);
    if (response.ok) { setMessage(`CSV cargado: ${body.created || 0} nuevos, ${body.updated || 0} actualizados.`); setTimeout(() => window.location.reload(), 900); } else setMessage(body.error || 'No se pudo importar el CSV.');
  }
  const initial: Record<string, string | number> = editing?._edit ? JSON.parse(String(editing._edit)) : {};
  const modalOpen = open || editing !== null;
  const close = () => { setOpen(false); setEditing(null); setMessage(''); };
  const cell = (row: Row, key: string) => {
    const value = row[key];
    if (key === 'status') return <span className={'badge ' + (greenStatuses.has(String(value)) ? 'badge-green' : yellowStatuses.has(String(value)) ? 'badge-yellow' : 'badge-red')}>{value}</span>;
    if (moneyKeys.has(key)) return <strong>{typeof value === 'number' ? money(value) : value}</strong>;
    return value;
  };
  return <>
    <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div><div className="actions" style={{ marginTop: 0, flexWrap: 'wrap' }}>{exportCsv && <button className="btn btn-secondary" onClick={download}><Download size={15} /> Exportar CSV</button>}{importCsvEndpoint && <label className="btn btn-secondary"><Upload size={15} /> {importing ? 'Importando…' : 'Importar CSV'}<input type="file" accept=".csv,text/csv" onChange={(event) => void importCsv(event)} hidden disabled={importing} /></label>}{extraActions}{createEndpoint && <button className="btn btn-primary" onClick={() => { setMessage(''); setOpen(true); }}><Plus size={16} /> {action}</button>}</div></div>{message && !modalOpen && <p role="status" style={{ color: message.startsWith('CSV cargado') ? 'var(--accent-dark)' : 'var(--danger)', fontSize: 13 }}>{message}</p>}
    <section className="panel"><div className="filter-row"><div style={{ position: 'relative', flex: '1 1 240px' }}><Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--muted)' }} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} style={{ width: '100%', paddingLeft: 36 }} /></div>{statuses.length > 1 && <select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">Todos los estados</option>{statuses.map((value) => <option key={value} value={value}>{value}</option>)}</select>}</div><div style={{ overflowX: 'auto' }}><table className="data-table"><thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}{editEndpoint && <th aria-label="Acciones" />}</tr></thead><tbody>{filtered.map((row, index) => <tr key={String(row.id || index)}>{columns.map((column) => <td key={column.key}>{cell(row, column.key)}</td>)}{editEndpoint && <td style={{ textAlign: 'right' }}><button className="btn btn-ghost" style={{ padding: '4px 8px' }} onClick={() => { setMessage(''); setEditing(row); }} aria-label={`Editar ${row.name}`}><Pencil size={14} /> Editar</button></td>}</tr>)}</tbody></table>{!filtered.length && <div className="empty">{empty}</div>}</div><div style={{ marginTop: 16, color: 'var(--muted)', fontSize: 12 }}>Mostrando {filtered.length} de {rows.length} registros</div></section>
    {modalOpen && <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal-card"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div><h2>{editing ? `Editar ${editing.name}` : action}</h2><p className="panel-subtitle">Completá los datos y tocá Guardar.</p></div><button className="btn btn-ghost" onClick={close}>Cerrar</button></div><form onSubmit={submit} key={editing ? String(editing.id) : 'new'}>{createFields.map((field) => <div className="field" key={field.name}><label htmlFor={`f-${field.name}`}>{field.label}</label>{field.searchEndpoint ? <ProductSearchField field={field} /> : field.options ? <select id={`f-${field.name}`} name={field.name} required={field.required !== false} defaultValue={String(initial[field.name] ?? '')}><option value="">{field.required !== false ? 'Seleccionar…' : 'Sin asignar'}</option>{field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : field.type === 'barcode' ? <BarcodeInput field={field} initial={String(initial[field.name] ?? '')} /> : <input id={`f-${field.name}`} name={field.name} type={field.type || 'text'} step={field.step || (field.type === 'number' ? 'any' : undefined)} required={field.required !== false} defaultValue={initial[field.name] ?? ''} />}{field.hint && <small style={{ color: 'var(--muted)' }}>{field.hint}</small>}</div>)}{message && <p style={{ fontSize: 13, color: message.startsWith('Guardado') || message === 'Eliminado.' ? 'var(--accent-dark)' : 'var(--danger)' }}>{message}</p>}<button className="btn btn-primary" style={{ width: '100%' }}>Guardar</button>{editing && deleteLabel && <button type="button" className="btn btn-ghost" style={{ width: '100%', marginTop: 8, color: 'var(--danger)' }} onClick={() => void remove()}><Trash2 size={14} /> {deleteLabel}</button>}</form></div></div>}
  </>;
}

/** Campo de código de barras: se puede tipear, usar el lector o escanear con la cámara. */
function BarcodeInput({ field, initial }: { field: Field; initial: string }) {
  const [value, setValue] = useState(initial);
  return <div style={{ display: 'flex', gap: 8 }}><input id={`f-${field.name}`} name={field.name} value={value} onChange={(event) => setValue(event.target.value)} required={field.required !== false} inputMode="numeric" autoComplete="off" style={{ flex: 1 }} /><ScanButton onCode={setValue} title="Escanear código con la cámara" /></div>;
}

function ProductSearchField({ field }: { field: Field }) {
  const [query, setQuery] = useState(''); const [results, setResults] = useState<{ id: number | string; name: string; barcode?: string; brand?: string; measure?: number; unit?: string }[]>([]); const [selected, setSelected] = useState<{ id: number | string; name: string; barcode?: string } | null>(null);
  function choose(product: { id: number | string; name: string; barcode?: string }) { setSelected(product); setQuery(''); setResults([]); }
  async function search(value: string) { setQuery(value); setSelected(null); if (!value.trim()) { setResults([]); return; } const response = await fetch(`${field.searchEndpoint}?q=${encodeURIComponent(value)}&pageSize=8`); const data = await response.json().catch(() => ({ rows: [] })); setResults(data.rows || []); }
  async function selectOnEnter(event: React.KeyboardEvent<HTMLInputElement>) { if (event.key !== 'Enter' || !query.trim()) return; event.preventDefault(); const exact = results.find((product) => product.barcode?.trim() === query.trim()); if (exact) { choose(exact); return; } const response = await fetch(`${field.searchEndpoint}?q=${encodeURIComponent(query.trim())}&pageSize=8`); const data = await response.json().catch(() => ({ rows: [] })); const rows = data.rows || []; const exactFresh = rows.find((product: { barcode?: string }) => product.barcode?.trim() === query.trim()); if (exactFresh) choose(exactFresh); else if (rows.length === 1) choose(rows[0]); else setResults(rows); }
  async function scanned(code: string) { const response = await fetch(`${field.searchEndpoint}?q=${encodeURIComponent(code)}&pageSize=8`); const data = await response.json().catch(() => ({ rows: [] })); const rows = data.rows || []; const exact = rows.find((product: { barcode?: string }) => product.barcode?.trim() === code) || (rows.length === 1 ? rows[0] : null); if (exact) choose(exact); else { setQuery(code); setResults(rows); } }
  return <div style={{ position: 'relative' }}><div style={{ display: 'flex', gap: 8 }}><input style={{ flex: 1 }} value={selected?.name || query} onChange={(event) => void search(event.target.value)} onKeyDown={(event) => void selectOnEnter(event)} placeholder="Código de barras o nombre del producto…" autoComplete="off" required={!selected} /><ScanButton onCode={(code) => void scanned(code)} title="Buscar producto con la cámara" /></div>{selected && <><input type="hidden" name={field.name} value={selected.id} /><small style={{ display: 'block', color: 'var(--accent-dark)', marginTop: 5 }}>{selected.barcode ? `Código ${selected.barcode}` : 'Producto seleccionado'}</small></>}{!selected && results.length > 0 && <div className="search-results">{results.map((product) => <button type="button" key={product.id} onClick={() => choose(product)}>{product.name}{product.measure || product.unit ? ` · ${formatPresentation(product.measure, product.unit)}` : ''}{product.brand ? ` · ${product.brand}` : ''}{product.barcode ? ` · ${product.barcode}` : ''}</button>)}</div>}</div>;
}
