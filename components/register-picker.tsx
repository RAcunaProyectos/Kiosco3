'use client';

import { useEffect, useState } from 'react';
import { WalletCards } from 'lucide-react';
import type { CashRegister } from '@/lib/cash';
import { getCurrentRegister, onRegisterChange, setCurrentRegister } from '@/lib/current-register';

/** Hook: cajas de la sucursal y la elegida en este equipo (por defecto, la primera). */
export function useRegisters() {
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const sync = (list: CashRegister[]) => { const saved = getCurrentRegister(); const valid = list.find((r) => r.id === saved)?.id || list[0]?.id || null; if (valid && valid !== saved) setCurrentRegister(valid); setCurrent(valid); };
    const load = () => fetch('/api/registers').then((r) => r.json()).then((d) => { if (!alive) return; const list = d.rows || []; setRegisters(list); sync(list); }).catch(() => undefined);
    void load();
    const off = onRegisterChange(() => { setCurrent(getCurrentRegister()); });
    window.addEventListener('kiosko-cajas-actualizadas', load);
    return () => { alive = false; off(); window.removeEventListener('kiosko-cajas-actualizadas', load); };
  }, []);
  return { registers, current, currentName: registers.find((r) => r.id === current)?.name || null };
}

/** Selector "¿en qué caja estoy?" de la barra superior. Se recuerda en este equipo. */
export function RegisterPicker() {
  const { registers, current } = useRegisters();
  if (!registers.length) return null;
  if (registers.length === 1) return <span className="context-select" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><WalletCards size={15} /> {registers[0].name}</span>;
  return <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><WalletCards size={15} aria-hidden /><select className="context-select" aria-label="Caja de este equipo" value={current || ''} onChange={(e) => setCurrentRegister(e.target.value)}>{registers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>;
}
