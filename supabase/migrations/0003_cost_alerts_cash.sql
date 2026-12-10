-- Etapa 1: costo y ganancia, alertas de stock/vencimientos y movimientos de caja.

-- ---------- Costo y ganancia ----------
alter table public.products add column if not exists cost numeric(12,2) check (cost is null or cost >= 0);
alter table public.sale_items add column if not exists unit_cost numeric(12,2);

-- Guarda el costo vigente al momento de vender, para calcular la ganancia real aunque después cambie.
create or replace function public.snapshot_sale_item_cost() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.unit_cost is null then select cost into new.unit_cost from public.products where id=new.product_id; end if;
  return new;
end; $$;
drop trigger if exists sale_items_cost_snapshot on public.sale_items;
create trigger sale_items_cost_snapshot before insert on public.sale_items for each row execute function public.snapshot_sale_item_cost();

-- Actualización masiva v2: puede cambiar precio de venta, costo o ambos, y fijar el precio por margen sobre el costo.
-- Debe coincidir con computePriceChange (lib/pricing.ts).
drop function if exists public.update_product_prices(uuid, text, text[], uuid, text, numeric, numeric, boolean);
create or replace function public.update_product_prices(target_org uuid, scope text, match_values text[], target_supplier uuid, price_mode text, amount numeric, round_to numeric, preview boolean, target_field text default 'price')
returns jsonb language plpgsql security definer set search_path=public as $$
declare affected integer; result jsonb;
begin
  if not public.has_role(target_org, array['owner','manager']::public.member_role[]) then raise exception 'not authorized'; end if;
  if scope not in ('barcode','brand','supplier','all') then raise exception 'invalid scope'; end if;
  if price_mode not in ('percent','fixed','margin') then raise exception 'invalid mode'; end if;
  if target_field not in ('price','cost','both') then raise exception 'invalid field'; end if;
  if price_mode='percent' and (amount <= -100 or amount > 1000 or amount = 0) then raise exception 'invalid percent'; end if;
  if price_mode='margin' and (amount < 0 or amount > 1000) then raise exception 'invalid margin'; end if;
  if price_mode='fixed' and (amount < 0 or target_field='both') then raise exception 'invalid price'; end if;

  create temp table if not exists _price_changes (id uuid, name text, barcode text, brand text, old_price numeric, new_price numeric, old_cost numeric, new_cost numeric) on commit drop;
  truncate _price_changes;
  insert into _price_changes
  select c.id, c.name, c.barcode, c.brand, c.price, greatest(0, c.new_price)::numeric(12,2), c.cost, case when c.new_cost is null then null else greatest(0, c.new_cost)::numeric(12,2) end
  from (
    select p.id, p.name, p.barcode, p.brand, p.price, p.cost,
      case
        when price_mode='margin' then case when coalesce(round_to,0) > 0 then ceil(p.cost * (1 + amount/100) / round_to) * round_to else round(p.cost * (1 + amount/100), 2) end
        when target_field='cost' then p.price
        when price_mode='fixed' then round(amount, 2)
        when coalesce(round_to,0) > 0 then ceil(p.price * (1 + amount/100) / round_to) * round_to
        else round(p.price * (1 + amount/100), 2)
      end as new_price,
      case
        when price_mode='margin' or target_field='price' then p.cost
        when price_mode='fixed' then round(amount, 2)
        when p.cost is null then null
        else round(p.cost * (1 + amount/100), 2)
      end as new_cost
    from public.products p
    where p.organization_id=target_org and p.active
      and (price_mode<>'margin' or p.cost is not null)
      and (target_field<>'cost' or price_mode='fixed' or p.cost is not null)
      and (
        (scope='barcode' and p.barcode = any(coalesce(match_values, '{}'))) or
        (scope='brand' and lower(trim(p.brand)) in (select lower(trim(v)) from unnest(coalesce(match_values, '{}')) v)) or
        (scope='supplier' and p.supplier_id = target_supplier) or
        scope='all'
      )
  ) c;
  select count(*) into affected from _price_changes;

  if not preview and affected > 0 then
    update public.products p set price=c.new_price, cost=c.new_cost, updated_at=now() from _price_changes c where p.id=c.id;
    insert into public.audit_logs(organization_id, actor_id, action, entity_type, metadata)
    values (target_org, auth.uid(), 'bulk_price_update', 'products', jsonb_build_object('scope',scope,'values',match_values,'supplier',target_supplier,'mode',price_mode,'field',target_field,'amount',amount,'round_to',round_to,'count',affected));
  end if;

  select jsonb_build_object('count', affected, 'items', coalesce(jsonb_agg(to_jsonb(c) order by c.name), '[]'::jsonb))
  into result from (select * from _price_changes order by name limit 200) c;
  return result;
end; $$;

-- ---------- Alertas ----------
create or replace function public.stock_alerts(target_org uuid, target_location uuid, days_ahead integer default 30) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare low jsonb; expiring jsonb;
begin
  if not public.is_member(target_org) then raise exception 'not authorized'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.stock, x.name), '[]'::jsonb) into low from (
    select p.id, p.name, p.brand, p.barcode, p.min_stock, coalesce(sum(l.quantity), 0)::integer as stock
    from public.products p
    left join public.inventory_lots l on l.product_id=p.id and l.location_id=target_location
    where p.organization_id=target_org and p.active and p.min_stock > 0
    group by p.id
    having coalesce(sum(l.quantity), 0) <= p.min_stock
    order by coalesce(sum(l.quantity), 0), p.name limit 100) x;
  select coalesce(jsonb_agg(to_jsonb(y) order by y.expires_on), '[]'::jsonb) into expiring from (
    select l.id, p.name, p.brand, l.lot_code, l.expires_on, l.quantity, (l.expires_on - current_date) as days
    from public.inventory_lots l join public.products p on p.id=l.product_id
    where l.organization_id=target_org and l.location_id=target_location and l.quantity > 0
      and l.expires_on is not null and l.expires_on <= current_date + days_ahead
    order by l.expires_on limit 100) y;
  return jsonb_build_object('lowStock', low, 'expiring', expiring);
end; $$;

-- ---------- Movimientos de caja (gastos, retiros, ingresos, pagos a proveedores) ----------
alter table public.cash_movements add column if not exists created_by uuid references auth.users(id);
alter table public.cash_sessions add column if not exists summary jsonb;

create or replace function public.add_cash_movement(target_org uuid, target_location uuid, kind text, movement_amount numeric, movement_note text) returns uuid language plpgsql security definer set search_path=public as $$
declare session_id uuid; movement_id uuid;
begin
  if not public.has_role(target_org, array['owner','manager','cashier']::public.member_role[]) then raise exception 'not authorized'; end if;
  if kind not in ('expense','withdrawal','deposit','supplier_payment') then raise exception 'invalid kind'; end if;
  if movement_amount is null or movement_amount <= 0 or movement_amount > 1000000000 then raise exception 'invalid amount'; end if;
  if not exists (select 1 from public.locations where id=target_location and organization_id=target_org and active) then raise exception 'invalid location'; end if;
  select id into session_id from public.cash_sessions where organization_id=target_org and location_id=target_location and closed_at is null for update;
  if session_id is null then
    insert into public.cash_sessions(organization_id, location_id, opened_by, opening_amount) values (target_org, target_location, auth.uid(), 0) returning id into session_id;
  end if;
  insert into public.cash_movements(organization_id, cash_session_id, type, amount, note, created_by)
  values (target_org, session_id, kind, movement_amount, nullif(trim(coalesce(movement_note, '')), ''), auth.uid()) returning id into movement_id;
  return movement_id;
end; $$;

-- Resumen de la caja abierta: ventas por medio de pago, movimientos y efectivo esperado.
create or replace function public.cash_session_summary(target_session uuid) returns jsonb language sql stable security definer set search_path=public as $$
  with s as (select * from public.cash_sessions where id=target_session),
  sales as (
    select coalesce(sum(total) filter (where payment_method='cash'),0) as cash, coalesce(sum(total) filter (where payment_method='transfer'),0) as transfer,
      coalesce(sum(total) filter (where payment_method='card'),0) as card, coalesce(sum(total) filter (where payment_method='credit'),0) as credit,
      coalesce(sum(total),0) as total, count(*) as sales
    from public.sales x, s where x.organization_id=s.organization_id and x.location_id=s.location_id and x.created_at >= s.opened_at and (s.closed_at is null or x.created_at <= s.closed_at)),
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

create or replace function public.open_cash_summary(target_org uuid, target_location uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare open_id uuid; last_row public.cash_sessions; result jsonb; movements jsonb;
begin
  if not public.is_member(target_org) then raise exception 'not authorized'; end if;
  select id into open_id from public.cash_sessions where organization_id=target_org and location_id=target_location and closed_at is null;
  select * into last_row from public.cash_sessions where organization_id=target_org and location_id=target_location and closed_at is not null order by closed_at desc limit 1;
  if open_id is not null then
    result := public.cash_session_summary(open_id);
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'type', type, 'amount', amount, 'note', note, 'createdAt', created_at) order by created_at desc), '[]'::jsonb)
      into movements from public.cash_movements where cash_session_id=open_id;
  else
    result := jsonb_build_object('cash',0,'transfer',0,'card',0,'credit',0,'total',0,'sales',0,'expenses',0,'withdrawals',0,'deposits',0,'supplierPayments',0,'expectedCash',0,'opening',0);
    movements := '[]'::jsonb;
  end if;
  return result || jsonb_build_object('open', open_id is not null, 'movements', movements, 'lastClosed', case when last_row.id is null then null else coalesce(last_row.summary, '{}'::jsonb) || jsonb_build_object('closedAt', last_row.closed_at, 'counted', last_row.counted_amount, 'difference', last_row.difference) end);
end; $$;

-- Cierre con arqueo: guarda lo contado, la diferencia y el resumen completo.
create or replace function public.close_cash_register(target_org uuid, target_location uuid, counted numeric) returns jsonb language plpgsql security definer set search_path=public as $$
declare session_row public.cash_sessions; result jsonb; expected numeric;
begin
  if not public.has_role(target_org, array['owner','manager','cashier']::public.member_role[]) then raise exception 'not authorized'; end if;
  if counted is not null and (counted < 0 or counted > 1000000000) then raise exception 'invalid amount'; end if;
  select * into session_row from public.cash_sessions where organization_id=target_org and location_id=target_location and closed_at is null for update;
  if session_row.id is null then raise exception 'no open cash session'; end if;
  result := public.cash_session_summary(session_row.id);
  expected := (result->>'expectedCash')::numeric;
  update public.cash_sessions set closed_by=auth.uid(), closed_at=now(), counted_amount=coalesce(counted, expected), difference=coalesce(counted - expected, 0), summary=result where id=session_row.id;
  return result || jsonb_build_object('closedAt', now(), 'counted', coalesce(counted, expected), 'difference', coalesce(counted - expected, 0));
end; $$;
