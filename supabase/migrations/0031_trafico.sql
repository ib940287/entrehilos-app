-- Tráfico de la tienda pública: cada página vista y cada clic (lo manda el navegador a /api/t).
-- No guarda nombres, correos, IP ni nada de la clienta: solo un id al azar del teléfono (visitor_id)
-- y uno de la visita (session_id), para contar visitantes y visitas.
-- Lo escribe solo el servidor (service_role); los socios lo leen en /trafico.
create table if not exists site_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  type text not null check (type in ('view', 'click')),
  path text not null,
  label text,           -- clics: el texto del botón o link
  visitor_id text not null,
  session_id text not null,
  source text,          -- de dónde llegó: instagram, google, whatsapp, directo…
  referrer text,        -- dominio que la mandó (si lo hay)
  device text,          -- celular / computadora / tablet
  country text          -- código del país (Vercel)
);
create index if not exists site_events_created_idx on site_events (created_at desc);
alter table site_events enable row level security;
create policy "socios_leen" on site_events for select to authenticated using (public.is_socio());
grant select on site_events to authenticated;
grant select, insert, delete on site_events to service_role;
grant usage on sequence site_events_id_seq to service_role;

-- Resumen para la página de tráfico (se calcula en la base para no traer miles de filas).
create or replace function public.site_stats(since timestamptz)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with e as (select * from site_events where created_at >= since),
  v as (select * from e where type = 'view'),
  first_view as (
    select distinct on (session_id) session_id, source, referrer, device, country, path
    from v order by session_id, created_at
  )
  select jsonb_build_object(
    'visitors', (select count(distinct visitor_id) from v),
    'sessions', (select count(distinct session_id) from v),
    'views', (select count(*) from v),
    'clicks', (select count(*) from e where type = 'click'),
    'live', (select count(distinct visitor_id) from site_events where created_at >= now() - interval '5 minutes'),
    'by_day', coalesce((select jsonb_agg(d order by d->>'day') from (
      select jsonb_build_object(
        'day', to_char(created_at at time zone 'America/Panama', 'YYYY-MM-DD'),
        'visitors', count(distinct visitor_id), 'views', count(*)) d
      from v group by to_char(created_at at time zone 'America/Panama', 'YYYY-MM-DD')
    ) x), '[]'::jsonb),
    'by_hour', coalesce((select jsonb_agg(h order by (h->>'hour')::int) from (
      select jsonb_build_object('hour', extract(hour from created_at at time zone 'America/Panama')::int, 'views', count(*)) h
      from v group by extract(hour from created_at at time zone 'America/Panama')
    ) x), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(p) from (
      select jsonb_build_object('path', path, 'views', count(*), 'visitors', count(distinct visitor_id)) p
      from v group by path order by count(*) desc limit 30
    ) x), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(s) from (
      select jsonb_build_object('source', coalesce(source, 'directo'), 'sessions', count(*)) s
      from first_view group by coalesce(source, 'directo') order by count(*) desc limit 12
    ) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(s) from (
      select jsonb_build_object('device', coalesce(device, 'otro'), 'sessions', count(*)) s
      from first_view group by coalesce(device, 'otro') order by count(*) desc
    ) x), '[]'::jsonb),
    'countries', coalesce((select jsonb_agg(s) from (
      select jsonb_build_object('country', coalesce(country, '?'), 'sessions', count(*)) s
      from first_view group by coalesce(country, '?') order by count(*) desc limit 8
    ) x), '[]'::jsonb),
    'landing', coalesce((select jsonb_agg(s) from (
      select jsonb_build_object('path', path, 'sessions', count(*)) s
      from first_view group by path order by count(*) desc limit 10
    ) x), '[]'::jsonb),
    'click_list', coalesce((select jsonb_agg(c) from (
      select jsonb_build_object('label', coalesce(label, '?'), 'clicks', count(*), 'visitors', count(distinct visitor_id)) c
      from e where type = 'click' group by coalesce(label, '?') order by count(*) desc limit 20
    ) x), '[]'::jsonb)
  );
$$;
revoke all on function public.site_stats(timestamptz) from public, anon;
grant execute on function public.site_stats(timestamptz) to authenticated;
