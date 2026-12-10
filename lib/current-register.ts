'use client';
/** Caja de este equipo (teléfono o compu): se guarda en el navegador y se manda con cada venta. */
const KEY = 'kiosko-caja';
const EVENT = 'kiosko-caja-cambio';

export function getCurrentRegister(): string | null { try { return localStorage.getItem(KEY); } catch { return null; } }
export function setCurrentRegister(id: string) { try { localStorage.setItem(KEY, id); } catch { /* sin storage */ } window.dispatchEvent(new Event(EVENT)); }
export function onRegisterChange(fn: () => void) { window.addEventListener(EVENT, fn); window.addEventListener('storage', fn); return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', fn); }; }
