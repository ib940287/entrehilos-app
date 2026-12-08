-- Pop-ups: eventos/ferias donde se vende en persona.
-- Las ventas rápidas son pedidos normales (ya entregados y pagados) con popup_id,
-- y los gastos del evento son gastos con popup_id. Así todo cuenta en el dashboard.
create table popups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text,
  date date not null default current_date,
  status text not null default 'activo' check (status in ('activo', 'cerrado')),
  drop_id uuid references drops(id) on delete set null,
  cash_start numeric(12,2) not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

alter table orders add column popup_id uuid references popups(id) on delete set null;
alter table expenses add column popup_id uuid references popups(id) on delete set null;
create index on orders(popup_id);
create index on expenses(popup_id);

alter table popups enable row level security;
create policy "socios_todo" on popups for all to authenticated
  using (public.is_socio()) with check (public.is_socio());
grant select, insert, update, delete on popups to authenticated;
