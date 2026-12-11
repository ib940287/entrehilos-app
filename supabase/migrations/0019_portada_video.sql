-- Ajustes de la tienda pública que los socios cambian desde el admin (por ahora: el video de la portada).
-- Clave/valor: 'hero_video' = URL pública del video (bucket products, carpeta portada/), 'hero_poster' = foto de portada del video.

create table if not exists shop_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

alter table shop_settings enable row level security;
create policy "socios_todo" on shop_settings for all to authenticated using (public.is_socio()) with check (public.is_socio());
create policy "tienda_lee" on shop_settings for select to anon using (true);

grant select, insert, update, delete on shop_settings to authenticated;
grant select on shop_settings to anon;
