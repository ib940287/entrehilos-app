-- Solo los correos en app_users (los socios) pueden ver o cambiar datos.
-- Así, aunque alguien lograra crear una cuenta en Supabase Auth, no vería nada.

create table app_users (
  email text primary key,
  name text,
  created_at timestamptz not null default now()
);
alter table app_users enable row level security;

create or replace function public.is_socio() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_users where lower(email) = lower(auth.jwt() ->> 'email'));
$$;
revoke all on function public.is_socio() from public, anon;
grant execute on function public.is_socio() to authenticated;

create policy "socios_leen_socios" on app_users for select to authenticated using (public.is_socio());

do $$
declare t text;
begin
  foreach t in array array['team_members','drops','materials','products','product_materials','customers','orders','order_items','item_stage_log','expenses','scenarios'] loop
    execute format('alter policy "socios_todo" on %I using (public.is_socio()) with check (public.is_socio())', t);
  end loop;
end $$;

alter policy "socios_recibos" on storage.objects
  using (bucket_id in ('receipts','products') and public.is_socio())
  with check (bucket_id in ('receipts','products') and public.is_socio());

-- Los correos de los socios se agregan aparte (no se guardan en el repo):
-- insert into app_users (email, name) values ('correo@ejemplo.com', 'Nombre');
