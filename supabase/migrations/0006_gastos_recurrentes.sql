-- Gastos recurrentes: plantillas como "Brice · $15 por día" que se registran según cuántos días/semanas/meses tocan.
create table recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  amount numeric(12,2) not null,
  unit text not null default 'dia' check (unit in ('dia', 'semana', 'mes', 'vez')),
  category text not null default 'Mano de obra',
  paid_by text not null default 'EntreHilos',
  drop_id uuid references drops(id) on delete set null,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table expenses add column recurring_id uuid references recurring_expenses(id) on delete set null;
create index on expenses(recurring_id);
alter table recurring_expenses enable row level security;
create policy "socios_todo" on recurring_expenses for all to authenticated
  using (public.is_socio()) with check (public.is_socio());
grant select, insert, update, delete on recurring_expenses to authenticated;
