-- 0006: varias cajas por sucursal. Productos, stock, clientes y fiado son compartidos;
-- cada caja tiene su propia sesión (apertura/cierre), sus ventas en efectivo y sus movimientos.

create table if not exists public.cash_registers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists cash_registers_name_unique on public.cash_registers(location_id, lower(name)) where active;
alter table public.cash_registers enable row level security;
drop policy if exists cash_registers_member on public.cash_registers;
create policy cash_registers_member on public.cash_registers for select using (public.is_member(organization_id));

-- Cada sucursal arranca con "Caja 1" (las existentes y las nuevas).
insert into public.cash_registers(organization_id, location_id, name)
  select l.organization_id, l.id, 'Caja 1' from public.locations l
  where not exists (select 1 from public.cash_registers r where r.location_id = l.id);
create or replace function public.create_default_register() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.cash_registers(organization_id, location_id, name) values (new.organization_id, new.id, 'Caja 1'); return new; end; $$;
drop trigger if exists on_location_created on public.locations;
create trigger on_location_created after insert on public.locations for each row execute function public.create_default_register();

-- Sesiones y ventas quedan asociadas a una caja.
alter table public.cash_sessions add column if not exists register_id uuid references public.cash_registers(id);
alter table public.sales add column if not exists register_id uuid references public.cash_registers(id);
update public.cash_sessions s set register_id = (select r.id from public.cash_registers r where r.location_id = s.location_id order by r.created_at limit 1) where s.register_id is null;
update public.sales s set register_id = (select r.id from public.cash_registers r where r.location_id = s.location_id order by r.created_at limit 1) where s.register_id is null;
create unique index if not exists cash_sessions_one_open_per_register on public.cash_sessions(register_id) where closed_at is null;
create index if not exists sales_register_created on public.sales(register_id, created_at);

-- Caja válida de la sucursal; si no se indica (o no existe), la primera activa.
create or replace function public.resolve_register(target_org uuid, target_location uuid, target_register uuid) returns uuid language sql stable security definer set search_path=public as $$
  select coalesce(
    (select id from public.cash_registers where id = target_register and organization_id = target_org and location_id = target_location and active),
    (select id from public.cash_registers where organization_id = target_org and location_id = target_location and active order by created_at limit 1));
$$;
revoke execute on function public.resolve_register(uuid,uuid,uuid) from public, anon, authenticated;

-- Sesión abierta de la caja (la abre si no hay).
create or replace function public.open_register_session(target_org uuid, target_location uuid, target_register uuid) returns uuid language plpgsql security definer set search_path=public as $$
declare session_id uuid;
begin
  select id into session_id from public.cash_sessions where register_id = target_register and closed_at is null for update;
  if session_id is null then
    insert into public.cash_sessions(organization_id, location_id, register_id, opened_by, opening_amount) values (target_org, target_location, target_register, auth.uid(), 0) returning id into session_id;
  end if;
  return session_id;
end; $$;
revoke execute on function public.open_register_session(uuid,uuid,uuid) from public, anon, authenticated;

-- Venta: igual que antes, pero registrada en la caja que la hizo (payload.register_id).
create or replace function public.record_sale(payload jsonb) returns uuid language plpgsql security definer set search_path=public as $$
declare sale_id uuid; item jsonb; lot record; remaining integer; line_total numeric(12,2); used integer; v_org uuid; v_loc uuid; v_register uuid; begin
  v_org := (payload->>'organization_id')::uuid; v_loc := (payload->>'location_id')::uuid;
  if not public.has_role(v_org, array['owner','manager','cashier']::public.member_role[]) then raise exception 'not authorized'; end if;
  if not exists (select 1 from public.locations where id=v_loc and organization_id=v_org and active) then raise exception 'invalid location'; end if;
  if payload ? 'customer_id' and nullif(payload->>'customer_id','') is not null and not exists (select 1 from public.customers where id=(payload->>'customer_id')::uuid and organization_id=v_org and active) then raise exception 'invalid customer'; end if;
  select id into sale_id from public.sales where organization_id=v_org and idempotency_key=payload->>'idempotency_key'; if sale_id is not null then return sale_id; end if;
  v_register := public.resolve_register(v_org, v_loc, nullif(payload->>'register_id','')::uuid);
  if v_register is null then raise exception 'no cash register'; end if;
  perform public.open_register_session(v_org, v_loc, v_register);
  insert into public.sales(organization_id,location_id,register_id,cashier_id,customer_id,payment_method,total,idempotency_key) values (v_org,v_loc,v_register,auth.uid(),nullif(payload->>'customer_id','')::uuid,(payload->>'payment_method')::public.payment_method,(payload->>'total')::numeric,payload->>'idempotency_key') returning id into sale_id;
  for item in select * from jsonb_array_elements(payload->'items') loop
    if not exists (select 1 from public.products where id=(item->>'product_id')::uuid and organization_id=v_org and active) then raise exception 'invalid product'; end if;
    remaining := (item->>'quantity')::integer; line_total := (item->>'subtotal')::numeric;
    insert into public.sale_items(organization_id,sale_id,product_id,product_name_snapshot,unit_price,discount_percent,quantity,subtotal) values (v_org,sale_id,(item->>'product_id')::uuid,item->>'name',(item->>'unit_price')::numeric,coalesce((item->>'discount_percent')::numeric,0),remaining,line_total);
    for lot in select * from public.inventory_lots where organization_id=v_org and location_id=v_loc and product_id=(item->>'product_id')::uuid and quantity>0 order by expires_on nulls last,created_at for update loop
      exit when remaining=0; used := least(remaining,lot.quantity); update public.inventory_lots set quantity=quantity-used where id=lot.id; insert into public.inventory_movements(organization_id,location_id,product_id,lot_id,type,quantity,sale_id,created_at) values (v_org,v_loc,(item->>'product_id')::uuid,lot.id,'sale',-used,sale_id,now()); remaining := remaining-used;
    end loop; if remaining>0 then raise exception 'insufficient stock for product %',item->>'product_id'; end if;
  end loop;
  insert into public.sale_payments(organization_id,sale_id,method,amount) values (v_org,sale_id,(payload->>'payment_method')::public.payment_method,(payload->>'total')::numeric);
  if (payload->>'payment_method')='credit' then insert into public.account_movements(organization_id,customer_id,sale_id,type,amount) values (v_org,(payload->>'customer_id')::uuid,sale_id,'credit_sale',(payload->>'total')::numeric); update public.customers set balance=balance+(payload->>'total')::numeric where id=(payload->>'customer_id')::uuid; end if;
  return sale_id;
end; $$;

-- Resumen de una sesión: solo las ventas de SU caja.
create or replace function public.cash_session_summary(target_session uuid) returns jsonb language sql stable security definer set search_path=public as $$
  with s as (select * from public.cash_sessions where id=target_session),
  sales as (
    select coalesce(sum(total) filter (where payment_method='cash'),0) as cash, coalesce(sum(total) filter (where payment_method='transfer'),0) as transfer,
      coalesce(sum(total) filter (where payment_method='card'),0) as card, coalesce(sum(total) filter (where payment_method='credit'),0) as credit,
      coalesce(sum(total),0) as total, count(*) as sales
    from public.sales x, s where x.organization_id=s.organization_id and x.register_id=s.register_id and x.created_at >= s.opened_at and (s.closed_at is null or x.created_at <= s.closed_at)),
  mov as (
    select coalesce(sum(amount) filter (where type='expense'),0) as expenses, coalesce(sum(amount) filter (where type='withdrawal'),0) as withdrawals,
      coalesce(sum(amount) filter (where type='deposit'),0) as deposits, coalesce(sum(amount) filter (where type='supplier_payment'),0) as supplier_payments
    from public.cash_movements where cash_session_id=target_session)
  select jsonb_build_object('sessionId', s.id, 'openedAt', s.opened_at, 'opening', s.opening_amount,
    'cash', sales.cash, 'transfer', sales.transfer, 'card', sales.card, 'credit', sales.credit, 'total', sales.total, 'sales', sales.sales,
    'expenses', mov.expenses, 'withdrawals', mov.withdrawals, 'deposits', mov.deposits, 'supplierPayments', mov.supplier_payments,
    'expectedCash', s.opening_amount + sales.cash + mov.deposits - mov.expenses - mov.withdrawals - mov.supplier_payments)
  from s, sales, mov;
$$;
revoke execute on function public.cash_session_summary(uuid) from public, anon, authenticated;

-- Panorama de todas las cajas: cada una con su caja abierta, movimientos y último cierre,
-- más el total general y los cierres de hoy.
create or replace function public.cash_overview(target_org uuid, target_location uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare reg record; open_id uuid; last_row public.cash_sessions; item jsonb; registers jsonb := '[]'::jsonb; closed_today jsonb; zero jsonb;
begin
  if not public.is_org_admin(target_org) then raise exception 'not authorized'; end if;
  zero := jsonb_build_object('cash',0,'transfer',0,'card',0,'credit',0,'total',0,'sales',0,'expenses',0,'withdrawals',0,'deposits',0,'supplierPayments',0,'expectedCash',0,'opening',0);
  for reg in select * from public.cash_registers where organization_id=target_org and location_id=target_location and active order by created_at loop
    select id into open_id from public.cash_sessions where register_id=reg.id and closed_at is null;
    select * into last_row from public.cash_sessions where register_id=reg.id and closed_at is not null order by closed_at desc limit 1;
    item := case when open_id is null then zero else public.cash_session_summary(open_id) end;
    item := item || jsonb_build_object('registerId', reg.id, 'name', reg.name, 'open', open_id is not null,
      'movements', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'amount', amount, 'note', note, 'createdAt', created_at) order by created_at desc) from public.cash_movements where cash_session_id=open_id), '[]'::jsonb),
      'lastClosed', case when last_row.id is null then null else coalesce(last_row.summary, '{}'::jsonb) || jsonb_build_object('closedAt', last_row.closed_at, 'counted', last_row.counted_amount, 'difference', last_row.difference) end);
    registers := registers || jsonb_build_array(item);
  end loop;
  select coalesce(jsonb_agg(coalesce(s.summary, '{}'::jsonb) || jsonb_build_object('registerId', s.register_id, 'name', coalesce(r.name, 'Caja'), 'closedAt', s.closed_at, 'counted', s.counted_amount, 'difference', s.difference) order by s.closed_at), '[]'::jsonb)
    into closed_today
    from public.cash_sessions s left join public.cash_registers r on r.id = s.register_id
    where s.organization_id=target_org and s.location_id=target_location and s.closed_at is not null
      and (s.closed_at at time zone 'America/Argentina/Buenos_Aires')::date = (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  return jsonb_build_object('registers', registers, 'closedToday', closed_today);
end; $$;

-- Movimiento de caja en una caja puntual.
create or replace function public.register_cash_movement(target_org uuid, target_location uuid, target_register uuid, kind text, movement_amount numeric, movement_note text) returns uuid language plpgsql security definer set search_path=public as $$
declare v_register uuid; session_id uuid; movement_id uuid;
begin
  if not public.has_role(target_org, array['owner','manager']::public.member_role[]) then raise exception 'not authorized'; end if;
  if kind not in ('expense','withdrawal','deposit','supplier_payment') then raise exception 'invalid kind'; end if;
  if movement_amount is null or movement_amount <= 0 or movement_amount > 1000000000 then raise exception 'invalid amount'; end if;
  v_register := public.resolve_register(target_org, target_location, target_register);
  if v_register is null or (target_register is not null and v_register <> target_register) then raise exception 'invalid register'; end if;
  session_id := public.open_register_session(target_org, target_location, v_register);
  insert into public.cash_movements(organization_id, cash_session_id, type, amount, note, created_by)
  values (target_org, session_id, kind, movement_amount, nullif(trim(coalesce(movement_note, '')), ''), auth.uid()) returning id into movement_id;
  return movement_id;
end; $$;

-- Cierre con arqueo de una caja puntual.
create or replace function public.close_register(target_org uuid, target_location uuid, target_register uuid, counted numeric) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_register uuid; session_row public.cash_sessions; result jsonb; expected numeric;
begin
  if not public.has_role(target_org, array['owner','manager']::public.member_role[]) then raise exception 'not authorized'; end if;
  if counted is not null and (counted < 0 or counted > 1000000000) then raise exception 'invalid amount'; end if;
  v_register := public.resolve_register(target_org, target_location, target_register);
  if v_register is null or (target_register is not null and v_register <> target_register) then raise exception 'invalid register'; end if;
  select * into session_row from public.cash_sessions where register_id=v_register and closed_at is null for update;
  if session_row.id is null then raise exception 'no open cash session'; end if;
  result := public.cash_session_summary(session_row.id);
  expected := (result->>'expectedCash')::numeric;
  update public.cash_sessions set closed_by=auth.uid(), closed_at=now(), counted_amount=coalesce(counted, expected), difference=coalesce(counted - expected, 0), summary=result where id=session_row.id;
  return result || jsonb_build_object('closedAt', now(), 'counted', coalesce(counted, expected), 'difference', coalesce(counted - expected, 0));
end; $$;

-- Alta, renombre y baja de cajas (solo dueño/encargado).
create or replace function public.manage_cash_register(target_org uuid, target_location uuid, action text, target_register uuid, register_name text) returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid; v_name text := nullif(trim(coalesce(register_name, '')), '');
begin
  if not public.has_role(target_org, array['owner','manager']::public.member_role[]) then raise exception 'not authorized'; end if;
  if not exists (select 1 from public.locations where id=target_location and organization_id=target_org and active) then raise exception 'invalid location'; end if;
  if action = 'create' then
    if (select count(*) from public.cash_registers where location_id=target_location and active) >= 20 then raise exception 'too many registers'; end if;
    if v_name is null then v_name := 'Caja ' || ((select count(*) from public.cash_registers where location_id=target_location) + 1); end if;
    if exists (select 1 from public.cash_registers where location_id=target_location and active and lower(name)=lower(v_name)) then raise exception 'duplicate name'; end if;
    insert into public.cash_registers(organization_id, location_id, name) values (target_org, target_location, v_name) returning id into v_id;
    return v_id;
  end if;
  select id into v_id from public.cash_registers where id=target_register and organization_id=target_org and location_id=target_location and active;
  if v_id is null then raise exception 'invalid register'; end if;
  if action = 'rename' then
    if v_name is null then raise exception 'invalid name'; end if;
    if exists (select 1 from public.cash_registers where location_id=target_location and active and lower(name)=lower(v_name) and id<>v_id) then raise exception 'duplicate name'; end if;
    update public.cash_registers set name=v_name where id=v_id;
  elsif action = 'remove' then
    if exists (select 1 from public.cash_sessions where register_id=v_id and closed_at is null) then raise exception 'register open'; end if;
    if (select count(*) from public.cash_registers where location_id=target_location and active) <= 1 then raise exception 'last register'; end if;
    update public.cash_registers set active=false where id=v_id;
  else raise exception 'invalid action'; end if;
  return v_id;
end; $$;

-- Compatibilidad con la versión anterior de la app (usa la primera caja).
create or replace function public.add_cash_movement(target_org uuid, target_location uuid, kind text, movement_amount numeric, movement_note text) returns uuid language sql security definer set search_path=public as $$
  select public.register_cash_movement(target_org, target_location, null, kind, movement_amount, movement_note);
$$;
create or replace function public.close_cash_register(target_org uuid, target_location uuid, counted numeric) returns jsonb language sql security definer set search_path=public as $$
  select public.close_register(target_org, target_location, null, counted);
$$;
