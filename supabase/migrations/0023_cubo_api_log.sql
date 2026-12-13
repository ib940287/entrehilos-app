-- Registro de cada petición a la API de CuboPago y de cada aviso (webhook) recibido.
-- Cubo pide ejemplos de peticiones y respuestas para aprobar el paso a producción.
-- Nunca guarda la API key. Solo lo lee/escribe el servidor (service_role).
create table if not exists cubo_api_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  env text,                 -- sandbox / produccion (según CUBO_API_URL)
  direction text not null,  -- 'request' (nosotros → Cubo) o 'webhook' (Cubo → nosotros)
  method text,
  path text,
  request jsonb,
  status int,
  response jsonb,
  duration_ms int
);
alter table cubo_api_log enable row level security;
grant select, insert on cubo_api_log to service_role;
grant usage on sequence cubo_api_log_id_seq to service_role;
