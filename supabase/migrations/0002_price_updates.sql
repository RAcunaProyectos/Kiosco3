-- Proveedor por producto + actualización masiva de precios (inflación).

alter table public.products add column if not exists supplier_id uuid references public.suppliers(id) on delete set null;
create index if not exists products_org_supplier_idx on public.products(organization_id, supplier_id);
create index if not exists products_org_brand_idx on public.products(organization_id, lower(brand));

-- Un producto solo puede apuntar a un proveedor de su misma organización.
create or replace function public.check_product_supplier() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.supplier_id is not null and not exists (select 1 from public.suppliers where id=new.supplier_id and organization_id=new.organization_id) then
    raise exception 'invalid supplier';
  end if;
  return new;
end; $$;
drop trigger if exists products_supplier_check on public.products;
create trigger products_supplier_check before insert or update of supplier_id, organization_id on public.products for each row execute function public.check_product_supplier();

-- Marcas distintas del catálogo, para el selector de "cambiar precios por marca".
create or replace function public.product_brands(target_org uuid) returns table(brand text) language sql stable security definer set search_path=public as $$
  select distinct trim(p.brand) from public.products p
  where public.is_member(target_org) and p.organization_id=target_org and p.active and nullif(trim(p.brand),'') is not null
  order by 1;
$$;

-- Cambia precios en bloque. scope: barcode | brand | supplier | all. price_mode: percent | fixed.
-- Con preview=true solo devuelve qué cambiaría. Debe coincidir con computeNewPrice (lib/pricing.ts).
create or replace function public.update_product_prices(target_org uuid, scope text, match_values text[], target_supplier uuid, price_mode text, amount numeric, round_to numeric, preview boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
declare affected integer; result jsonb;
begin
  if not public.has_role(target_org, array['owner','manager']::public.member_role[]) then raise exception 'not authorized'; end if;
  if scope not in ('barcode','brand','supplier','all') then raise exception 'invalid scope'; end if;
  if price_mode not in ('percent','fixed') then raise exception 'invalid mode'; end if;
  if price_mode='percent' and (amount <= -100 or amount > 1000 or amount = 0) then raise exception 'invalid percent'; end if;
  if price_mode='fixed' and amount < 0 then raise exception 'invalid price'; end if;

  create temp table if not exists _price_changes (id uuid, name text, barcode text, brand text, old_price numeric, new_price numeric) on commit drop;
  truncate _price_changes;
  insert into _price_changes
  select p.id, p.name, p.barcode, p.brand, p.price,
    greatest(0, case
      when price_mode='fixed' then round(amount, 2)
      when coalesce(round_to,0) > 0 then ceil(p.price * (1 + amount/100) / round_to) * round_to
      else round(p.price * (1 + amount/100), 2)
    end)::numeric(12,2)
  from public.products p
  where p.organization_id=target_org and p.active and (
    (scope='barcode' and p.barcode = any(coalesce(match_values, '{}'))) or
    (scope='brand' and lower(trim(p.brand)) in (select lower(trim(v)) from unnest(coalesce(match_values, '{}')) v)) or
    (scope='supplier' and p.supplier_id = target_supplier) or
    scope='all'
  );
  select count(*) into affected from _price_changes;

  if not preview and affected > 0 then
    update public.products p set price=c.new_price, updated_at=now() from _price_changes c where p.id=c.id;
    insert into public.audit_logs(organization_id, actor_id, action, entity_type, metadata)
    values (target_org, auth.uid(), 'bulk_price_update', 'products', jsonb_build_object('scope',scope,'values',match_values,'supplier',target_supplier,'mode',price_mode,'amount',amount,'round_to',round_to,'count',affected));
  end if;

  select jsonb_build_object('count', affected, 'items', coalesce(jsonb_agg(to_jsonb(c) order by c.name), '[]'::jsonb))
  into result from (select * from _price_changes order by name limit 200) c;
  return result;
end; $$;
