-- Velocidad: las políticas RLS llamaban is_member()/has_role() UNA VEZ POR FILA.
-- Con 24.000 productos eso eran 24.000 consultas a memberships por cada pedido (~370 ms).
-- Ahora cada política compara organization_id contra la lista de kioscos del usuario,
-- que Postgres calcula una sola vez por consulta (InitPlan). Las reglas de acceso no cambian.

create or replace function public.member_orgs()
returns setof uuid language sql stable security definer set search_path = public as $$
  select organization_id from public.memberships where user_id = auth.uid();
$$;

create or replace function public.admin_orgs()
returns setof uuid language sql stable security definer set search_path = public as $$
  select organization_id from public.memberships where user_id = auth.uid() and role in ('owner','manager');
$$;

-- Igual que has_role(): exige el rol Y la suscripción vigente.
create or replace function public.role_orgs(allowed public.member_role[])
returns setof uuid language sql stable security definer set search_path = public as $$
  select m.organization_id from public.memberships m
  where m.user_id = auth.uid() and m.role = any(allowed) and public.org_active(m.organization_id);
$$;

revoke all on function public.member_orgs() from public;
revoke all on function public.admin_orgs() from public;
revoke all on function public.role_orgs(public.member_role[]) from public;
grant execute on function public.member_orgs() to authenticated;
grant execute on function public.admin_orgs() to authenticated;
grant execute on function public.role_orgs(public.member_role[]) to authenticated;

create or replace function pg_temp.fast_rls(expr text) returns text language sql immutable as $$
  select regexp_replace(
           regexp_replace(
             regexp_replace(expr,
               'is_member\((\w+)\)', '(\1 IN (SELECT public.member_orgs()))', 'g'),
             'is_org_admin\((\w+)\)', '(\1 IN (SELECT public.admin_orgs()))', 'g'),
           'has_role\((\w+), (ARRAY\[[^\]]*\])\)', '(\1 IN (SELECT public.role_orgs(\2)))', 'g');
$$;

do $$
declare r record; q text; c text;
begin
  for r in select tablename, policyname, qual, with_check from pg_policies where schemaname = 'public' loop
    q := pg_temp.fast_rls(r.qual);
    c := pg_temp.fast_rls(r.with_check);
    if q is distinct from r.qual then
      execute format('alter policy %I on public.%I using (%s)', r.policyname, r.tablename, q);
    end if;
    if c is distinct from r.with_check then
      execute format('alter policy %I on public.%I with check (%s)', r.policyname, r.tablename, c);
    end if;
  end loop;
end $$;

-- Listado de productos ordenado por nombre sin recorrer toda la tabla.
create index if not exists products_org_active_name_idx on public.products (organization_id, name) where active;

-- Búsqueda por texto parcial (nombre, marca o código) con trigramas.
create extension if not exists pg_trgm with schema extensions;
create index if not exists products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create index if not exists products_brand_trgm_idx on public.products using gin (brand extensions.gin_trgm_ops);
create index if not exists products_barcode_trgm_idx on public.products using gin (barcode extensions.gin_trgm_ops);
