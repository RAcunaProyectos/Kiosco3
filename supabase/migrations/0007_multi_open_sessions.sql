-- 0007: con varias cajas puede haber varias sesiones abiertas por sucursal (una por caja).
drop index if exists public.cash_one_open_per_location;
alter table public.cash_sessions drop constraint if exists cash_one_open_per_location;
