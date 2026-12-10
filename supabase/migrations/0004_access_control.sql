-- 0004: cuentas creadas solo por el administrador de la plataforma, vencimiento de
-- suscripción controlado en la base y analítica (ventas/caja) solo para el dueño.

-- 1) Administradores de la plataforma (vos). Sin políticas: solo el servidor (service role) la lee.
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;

-- 2) Alta de usuarios: si el panel de admin crea el usuario (app_metadata.managed, que solo
--    el service role puede escribir), no se crea un kiosco automático: el panel lo asigna.
create or replace function public.provision_new_account() returns trigger language plpgsql security definer set search_path=public as $$
declare new_org uuid; display_name text;
begin
  insert into public.profiles(id,full_name) values (new.id, nullif(new.raw_user_meta_data->>'full_name','')) on conflict (id) do nothing;
  if coalesce(new.raw_app_meta_data->>'managed','') = 'true' then return new; end if;
  display_name := coalesce(nullif(new.raw_user_meta_data->>'business_name',''), nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)) || ' · Kiosco';
  insert into public.organizations(name) values (display_name) returning id into new_org;
  insert into public.memberships(organization_id,user_id,role) values (new_org,new.id,'owner');
  insert into public.locations(organization_id,name) values (new_org,'Sucursal principal');
  -- Sin fecha de vencimiento: queda bloqueada hasta que el admin le cargue tiempo.
  insert into public.subscriptions(organization_id,status) values (new_org,'incomplete');
  return new;
end; $$;

-- 3) Suscripción vigente = tiene fecha de vencimiento futura y no está pausada/cancelada.
alter table public.organizations add column if not exists admin_notes text;
create or replace function public.org_active(target_org uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.subscriptions where organization_id=target_org and status not in ('paused','canceled') and current_period_end is not null and current_period_end > now());
$$;

-- Todas las escrituras (ventas, stock, precios, caja…) pasan por has_role: con la suscripción
-- vencida la base las rechaza aunque alguien intente saltarse la app.
create or replace function public.has_role(target_org uuid, allowed public.member_role[]) returns boolean language sql stable security definer set search_path=public as $$
  select public.org_active(target_org) and exists(select 1 from public.memberships where organization_id=target_org and user_id=auth.uid() and role=any(allowed));
$$;

-- Dueño (o encargado) de la cuenta, sin mirar la suscripción: para lecturas.
create or replace function public.is_org_admin(target_org uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.memberships where organization_id=target_org and user_id=auth.uid() and role in ('owner','manager'));
$$;

-- 4) La suscripción solo la modifica el panel de admin (service role).
drop policy if exists subscriptions_write on public.subscriptions;

-- 5) Ventas, caja y auditoría: solo las lee el dueño. La empleada vende igual porque
--    record_sale corre con permisos propios.
do $$ declare t text; begin
  foreach t in array array['sales','sale_items','sale_payments','cash_sessions','cash_movements','audit_logs'] loop
    execute format('drop policy if exists %I_member on public.%I;', t, t);
    execute format('drop policy if exists %I_owner_read on public.%I;', t, t);
    execute format('create policy %I_owner_read on public.%I for select using(public.is_org_admin(organization_id));', t, t);
  end loop;
end $$;

-- 6) Caja: solo dueño/encargado (ver, anotar movimientos y cerrar).
do $$ declare def text; fn text; begin
  foreach fn in array array['public.open_cash_summary(uuid,uuid)','public.add_cash_movement(uuid,uuid,text,numeric,text)','public.close_cash_register(uuid,uuid,numeric)'] loop
    def := pg_get_functiondef(fn::regprocedure);
    def := replace(def, 'if not public.is_member(target_org) then', 'if not public.is_org_admin(target_org) then');
    def := replace(def, 'array[''owner'',''manager'',''cashier'']::public.member_role[]', 'array[''owner'',''manager'']::public.member_role[]');
    if position('cashier' in def) > 0 or (fn like '%open_cash_summary%' and position('is_org_admin' in def) = 0) then raise exception 'no se pudo restringir %', fn; end if;
    execute def;
  end loop;
end $$;

-- 7) Cuentas existentes: 30 días para no cortarlas de golpe; las de los admins, sin vencimiento práctico.
update public.subscriptions set status='active', current_period_end = now() + interval '30 days', updated_at=now()
  where current_period_end is null;
insert into public.platform_admins(user_id)
  select id from auth.users where lower(email) in ('roman1440a@gmail.com','admin@kiosco.local')
  on conflict do nothing;
update public.subscriptions s set current_period_end = '2099-12-31', status='active', updated_at=now()
  from public.memberships m join public.platform_admins p on p.user_id=m.user_id
  where m.organization_id=s.organization_id and m.role='owner';
