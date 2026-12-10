-- Seed explícito solo para desarrollo. Nunca contiene datos de clientes reales.
insert into public.plans(code,name,monthly_amount,trial_days,max_locations) values
  ('starter','Inicial',9900,14,1),
  ('growth','Crecimiento',18900,14,3),
  ('scale','Escala',34900,14,20)
on conflict (code) do update set name=excluded.name,monthly_amount=excluded.monthly_amount,trial_days=excluded.trial_days,max_locations=excluded.max_locations;
