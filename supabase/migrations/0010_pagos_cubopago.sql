-- Pagos en línea con CuboPago.
-- Cada pedido tiene un token secreto para su link de pago público (/pagar/<token>).
-- Cada intento de cobro guarda el link de Cubo y, al confirmarse con Cubo, su resultado.
alter table orders add column if not exists pay_token uuid not null default gen_random_uuid();
create unique index if not exists orders_pay_token_key on orders(pay_token);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  provider text not null default 'cubo',
  payment_intent_token text unique,          -- id del link en Cubo
  checkout_url text,
  amount numeric(12,2) not null,
  status text not null default 'pendiente' check (status in ('pendiente','pagado','rechazado')),
  reference text,
  authorization_code text,
  card_brand text,
  masked_card text,
  rejection_reason text,
  paid_at timestamptz,
  checked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists payments_order_id_idx on payments(order_id);

-- Solo los socios ven los pagos. El link público y el aviso de Cubo usan la llave secreta del servidor.
alter table payments enable row level security;
create policy "socios_todo" on payments for all to authenticated
  using (is_socio()) with check (is_socio());
grant select, insert, update, delete on payments to authenticated;

-- La llave secreta del servidor (service_role) ignora RLS, pero en este proyecto
-- tampoco tiene permisos por defecto: se los damos para el link de pago y el aviso de Cubo.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
