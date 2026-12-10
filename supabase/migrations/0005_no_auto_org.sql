-- 0005: el alta pública está cerrada; el trigger ya no crea kioscos automáticamente.
-- Los kioscos los crea solo el panel del administrador (que asigna dueño, sucursal y vencimiento).
-- (Supabase aplica app_metadata después del INSERT, por eso no alcanzaba con la marca "managed".)
create or replace function public.provision_new_account() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,full_name) values (new.id, nullif(new.raw_user_meta_data->>'full_name','')) on conflict (id) do nothing;
  return new;
end; $$;
