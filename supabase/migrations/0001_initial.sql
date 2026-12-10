-- KioscoOS SaaS: schema multi-tenant. Ejecutar con Supabase CLI.
create extension if not exists pgcrypto;

create type public.member_role as enum ('owner','manager','cashier','viewer');
create type public.subscription_status as enum ('trialing','active','past_due','paused','canceled','incomplete');
create type public.payment_method as enum ('cash','card','transfer','credit');
create type public.inventory_movement_type as enum ('purchase','sale','adjustment','return','waste');
create type public.account_movement_type as enum ('credit_sale','payment','adjustment','void');

create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, full_name text, timezone text not null default 'America/Argentina/Buenos_Aires', created_at timestamptz not null default now());
create table public.organizations (id uuid primary key default gen_random_uuid(), name text not null, legal_name text, currency text not null default 'ARS', timezone text not null default 'America/Argentina/Buenos_Aires', created_at timestamptz not null default now(), deleted_at timestamptz);
create table public.memberships (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, role public.member_role not null default 'cashier', created_at timestamptz not null default now(), unique(organization_id,user_id));
create table public.locations (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, name text not null, address text, active boolean not null default true, created_at timestamptz not null default now(), unique(organization_id,name));
create table public.plans (id uuid primary key default gen_random_uuid(), code text not null unique, name text not null, monthly_amount numeric(12,2) not null check(monthly_amount >= 0), trial_days integer not null default 14, max_locations integer, active boolean not null default true);
create table public.subscriptions (id uuid primary key default gen_random_uuid(), organization_id uuid not null unique references public.organizations(id) on delete cascade, plan_id uuid references public.plans(id), provider text not null default 'mercadopago', provider_subscription_id text unique, status public.subscription_status not null default 'trialing', current_period_end timestamptz, grace_until timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.billing_events (id uuid primary key default gen_random_uuid(), provider text not null, provider_event_id text not null, organization_id uuid references public.organizations(id), event_type text not null, payload jsonb not null, processed_at timestamptz, error text, created_at timestamptz not null default now(), unique(provider,provider_event_id));

create table public.products (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, barcode text, name text not null, brand text, price numeric(12,2) not null check(price >= 0), measure numeric(12,3), unit text, discount_percent numeric(5,2) check(discount_percent between 0 and 100), discount_min_qty integer check(discount_min_qty is null or discount_min_qty > 0), min_stock integer not null default 0 check(min_stock >= 0), active boolean not null default true, legacy_id text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,barcode));
create index products_org_name_idx on public.products(organization_id,lower(name));
create index products_org_brand_idx on public.products(organization_id,lower(brand));
create table public.suppliers (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, name text not null, phone text, email text, visit_days text, legacy_id text, created_at timestamptz not null default now(), unique(organization_id,name));
create table public.inventory_lots (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, location_id uuid not null references public.locations(id), product_id uuid not null references public.products(id), supplier_id uuid references public.suppliers(id), lot_code text, expires_on date, quantity integer not null default 0 check(quantity >= 0), unit_cost numeric(12,2) check(unit_cost is null or unit_cost >= 0), legacy_id text, created_at timestamptz not null default now());
create index lots_fifo_idx on public.inventory_lots(organization_id,location_id,product_id,expires_on,created_at);
create table public.customers (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, name text not null, phone text, email text, credit_limit numeric(12,2), balance numeric(12,2) not null default 0 check(balance >= 0), active boolean not null default true, legacy_id text, created_at timestamptz not null default now(), unique(organization_id,name));
create table public.sales (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, location_id uuid not null references public.locations(id), cashier_id uuid not null references auth.users(id), customer_id uuid references public.customers(id), sale_number bigint generated always as identity, payment_method public.payment_method not null, total numeric(12,2) not null check(total >= 0), idempotency_key text not null, created_at timestamptz not null default now(), unique(organization_id,idempotency_key));
create index sales_org_created_idx on public.sales(organization_id,created_at desc);
create table public.sale_items (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, sale_id uuid not null references public.sales(id) on delete cascade, product_id uuid not null references public.products(id), product_name_snapshot text not null, unit_price numeric(12,2) not null, discount_percent numeric(5,2) not null default 0, quantity integer not null check(quantity > 0), subtotal numeric(12,2) not null, unique(sale_id,product_id));
create table public.sale_payments (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, sale_id uuid not null references public.sales(id) on delete cascade, method public.payment_method not null, amount numeric(12,2) not null check(amount > 0), created_at timestamptz not null default now());
create table public.inventory_movements (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, location_id uuid not null references public.locations(id), product_id uuid not null references public.products(id), lot_id uuid references public.inventory_lots(id), type public.inventory_movement_type not null, quantity integer not null, unit_cost numeric(12,2), sale_id uuid references public.sales(id), purchase_id uuid, reason text, created_at timestamptz not null default now());
create table public.account_movements (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, customer_id uuid not null references public.customers(id), sale_id uuid references public.sales(id), type public.account_movement_type not null, amount numeric(12,2) not null check(amount > 0), note text, created_at timestamptz not null default now());
create index account_customer_idx on public.account_movements(organization_id,customer_id,created_at desc);
create table public.cash_sessions (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, location_id uuid not null references public.locations(id), opened_by uuid not null references auth.users(id), closed_by uuid references auth.users(id), opening_amount numeric(12,2) not null check(opening_amount >= 0), counted_amount numeric(12,2), difference numeric(12,2), opened_at timestamptz not null default now(), closed_at timestamptz, notes text, unique(location_id,closed_at));
create table public.cash_movements (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, cash_session_id uuid not null references public.cash_sessions(id), type text not null, amount numeric(12,2) not null, sale_id uuid references public.sales(id), note text, created_at timestamptz not null default now());
create unique index cash_one_open_per_location on public.cash_sessions(location_id) where closed_at is null;
create table public.audit_logs (id uuid primary key default gen_random_uuid(), organization_id uuid references public.organizations(id) on delete set null, actor_id uuid references auth.users(id), action text not null, entity_type text not null, entity_id text, metadata jsonb, created_at timestamptz not null default now());

-- Cada alta de Supabase Auth obtiene su propia cuenta SaaS, kiosco inicial y membresía.
-- Esto evita que el frontend tenga que inventar o aceptar organization_id.
create or replace function public.provision_new_account() returns trigger language plpgsql security definer set search_path=public as $$
declare new_org uuid; display_name text;
begin
  display_name := coalesce(nullif(new.raw_user_meta_data->>'business_name',''), nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)) || ' · Kiosco';
  insert into public.profiles(id,full_name) values (new.id, nullif(new.raw_user_meta_data->>'full_name','')) on conflict (id) do nothing;
  insert into public.organizations(name) values (display_name) returning id into new_org;
  insert into public.memberships(organization_id,user_id,role) values (new_org,new.id,'owner');
  insert into public.locations(organization_id,name) values (new_org,'Sucursal principal');
  insert into public.subscriptions(organization_id,status) values (new_org,'trialing');
  return new;
end; $$;

create or replace function public.record_customer_payment(target_org uuid, target_customer uuid, payment_amount numeric) returns uuid language plpgsql security definer set search_path=public as $$
declare movement_id uuid; current_balance numeric;
begin
  if not public.has_role(target_org, array['owner','manager','cashier']::public.member_role[]) then raise exception 'not authorized'; end if;
  select balance into current_balance from public.customers where id=target_customer and organization_id=target_org and active for update;
  if current_balance is null then raise exception 'invalid customer'; end if;
  if payment_amount <= 0 or payment_amount > current_balance then raise exception 'payment exceeds balance'; end if;
  update public.customers set balance=balance-payment_amount where id=target_customer and organization_id=target_org;
  insert into public.account_movements(organization_id,customer_id,type,amount,note) values (target_org,target_customer,'payment',payment_amount,'Cobro registrado') returning id into movement_id;
  return movement_id;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.provision_new_account();

create or replace function public.is_member(target_org uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.memberships where organization_id=target_org and user_id=auth.uid()); $$;
create or replace function public.has_role(target_org uuid, allowed public.member_role[]) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.memberships where organization_id=target_org and user_id=auth.uid() and role=any(allowed)); $$;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.locations enable row level security;
alter table public.subscriptions enable row level security;
alter table public.products enable row level security;
alter table public.suppliers enable row level security;
alter table public.inventory_lots enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_payments enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.account_movements enable row level security;
alter table public.cash_sessions enable row level security;
alter table public.cash_movements enable row level security;
alter table public.audit_logs enable row level security;
alter table public.plans enable row level security;

create policy profile_self on public.profiles for all using(id=auth.uid()) with check(id=auth.uid());
create policy org_member on public.organizations for select using(public.is_member(id));
create policy plans_public on public.plans for select using(active);
create policy memberships_member on public.memberships for select using(public.is_member(organization_id));
create policy memberships_manage on public.memberships for all using(public.has_role(organization_id, array['owner','manager']::public.member_role[])) with check(public.has_role(organization_id, array['owner','manager']::public.member_role[]));
create policy locations_member on public.locations for select using(public.is_member(organization_id));
create policy locations_manage on public.locations for all using(public.has_role(organization_id, array['owner','manager']::public.member_role[])) with check(public.has_role(organization_id, array['owner','manager']::public.member_role[]));

do $$ declare t text; begin foreach t in array array['products','suppliers','inventory_lots','customers','sales','sale_items','sale_payments','inventory_movements','account_movements','cash_sessions','cash_movements','subscriptions','audit_logs'] loop execute format('create policy %I_member on public.%I for select using(public.is_member(organization_id));',t,t); execute format('create policy %I_write on public.%I for insert with check(public.has_role(organization_id, array[''owner'',''manager'',''cashier'']::public.member_role[]));',t,t); end loop; end $$;
create policy products_update on public.products for update using(public.has_role(organization_id, array['owner','manager']::public.member_role[])) with check(public.has_role(organization_id, array['owner','manager']::public.member_role[]));
create policy suppliers_update on public.suppliers for update using(public.has_role(organization_id, array['owner','manager']::public.member_role[])) with check(public.has_role(organization_id, array['owner','manager']::public.member_role[]));
create policy customers_update on public.customers for update using(public.has_role(organization_id, array['owner','manager']::public.member_role[])) with check(public.has_role(organization_id, array['owner','manager']::public.member_role[]));

create or replace function public.record_sale(payload jsonb) returns uuid language plpgsql security definer set search_path=public as $$
declare sale_id uuid; item jsonb; lot record; remaining integer; line_total numeric(12,2); used integer; begin
  if not public.has_role((payload->>'organization_id')::uuid, array['owner','manager','cashier']::public.member_role[]) then raise exception 'not authorized'; end if;
  if not exists (select 1 from public.locations where id=(payload->>'location_id')::uuid and organization_id=(payload->>'organization_id')::uuid and active) then raise exception 'invalid location'; end if;
  if payload ? 'customer_id' and nullif(payload->>'customer_id','') is not null and not exists (select 1 from public.customers where id=(payload->>'customer_id')::uuid and organization_id=(payload->>'organization_id')::uuid and active) then raise exception 'invalid customer'; end if;
  select id into sale_id from public.sales where organization_id=(payload->>'organization_id')::uuid and idempotency_key=payload->>'idempotency_key'; if sale_id is not null then return sale_id; end if;
  insert into public.cash_sessions(organization_id,location_id,opened_by,opening_amount) select (payload->>'organization_id')::uuid,(payload->>'location_id')::uuid,auth.uid(),0 where not exists (select 1 from public.cash_sessions where organization_id=(payload->>'organization_id')::uuid and location_id=(payload->>'location_id')::uuid and closed_at is null);
  insert into public.sales(organization_id,location_id,cashier_id,customer_id,payment_method,total,idempotency_key) values ((payload->>'organization_id')::uuid,(payload->>'location_id')::uuid,auth.uid(),nullif(payload->>'customer_id','')::uuid,(payload->>'payment_method')::public.payment_method,(payload->>'total')::numeric,payload->>'idempotency_key') returning id into sale_id;
  for item in select * from jsonb_array_elements(payload->'items') loop
    if not exists (select 1 from public.products where id=(item->>'product_id')::uuid and organization_id=(payload->>'organization_id')::uuid and active) then raise exception 'invalid product'; end if;
    remaining := (item->>'quantity')::integer; line_total := (item->>'subtotal')::numeric;
    insert into public.sale_items(organization_id,sale_id,product_id,product_name_snapshot,unit_price,discount_percent,quantity,subtotal) values ((payload->>'organization_id')::uuid,sale_id,(item->>'product_id')::uuid,item->>'name',(item->>'unit_price')::numeric,coalesce((item->>'discount_percent')::numeric,0),remaining,line_total);
    for lot in select * from public.inventory_lots where organization_id=(payload->>'organization_id')::uuid and location_id=(payload->>'location_id')::uuid and product_id=(item->>'product_id')::uuid and quantity>0 order by expires_on nulls last,created_at for update loop
      exit when remaining=0; used := least(remaining,lot.quantity); update public.inventory_lots set quantity=quantity-used where id=lot.id; insert into public.inventory_movements(organization_id,location_id,product_id,lot_id,type,quantity,sale_id,created_at) values ((payload->>'organization_id')::uuid,(payload->>'location_id')::uuid,(item->>'product_id')::uuid,lot.id,'sale',-used,sale_id,now()); remaining := remaining-used;
    end loop; if remaining>0 then raise exception 'insufficient stock for product %',item->>'product_id'; end if;
  end loop;
  insert into public.sale_payments(organization_id,sale_id,method,amount) values ((payload->>'organization_id')::uuid,sale_id,(payload->>'payment_method')::public.payment_method,(payload->>'total')::numeric);
  if (payload->>'payment_method')='credit' then insert into public.account_movements(organization_id,customer_id,sale_id,type,amount) values ((payload->>'organization_id')::uuid,(payload->>'customer_id')::uuid,sale_id,'credit_sale',(payload->>'total')::numeric); update public.customers set balance=balance+(payload->>'total')::numeric where id=(payload->>'customer_id')::uuid; end if;
  return sale_id;
end; $$;

create or replace function public.close_cash_session(target_org uuid, target_location uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare session_row public.cash_sessions; result jsonb;
begin
  if not public.has_role(target_org, array['owner','manager']::public.member_role[]) then raise exception 'not authorized'; end if;
  select * into session_row from public.cash_sessions where organization_id=target_org and location_id=target_location and closed_at is null for update;
  if session_row.id is null then raise exception 'no open cash session'; end if;
  select jsonb_build_object('sales',count(*),'cash',coalesce(sum(total) filter(where payment_method='cash'),0),'transfer',coalesce(sum(total) filter(where payment_method='transfer'),0),'card',coalesce(sum(total) filter(where payment_method='card'),0),'credit',coalesce(sum(total) filter(where payment_method='credit'),0),'total',coalesce(sum(total),0)) into result from public.sales where organization_id=target_org and location_id=target_location and created_at>=session_row.opened_at;
  update public.cash_sessions set closed_by=auth.uid(),closed_at=now(),counted_amount=(result->>'total')::numeric,difference=0 where id=session_row.id;
  return result || jsonb_build_object('closedAt',now());
end; $$;
