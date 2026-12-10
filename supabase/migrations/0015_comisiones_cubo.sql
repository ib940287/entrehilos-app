-- Comisiones de CuboPago (editables en Finanzas → CuboPago) para saber cuánto debe depositar Cubo.
create table if not exists cubo_fees (
  id int primary key default 1 check (id = 1),
  pct numeric(6,3) not null default 3.95,        -- % por transacción
  pos_fee numeric(8,2) not null default 0.15,    -- fee fijo por venta con POS
  link_fee numeric(8,2) not null default 0.35,   -- fee fijo por link de pago / tienda (3DS)
  intl_pct numeric(6,3) not null default 1.45,   -- % adicional si la tarjeta es internacional
  updated_at timestamptz not null default now()
);
insert into cubo_fees (id) values (1) on conflict do nothing;
alter table cubo_fees enable row level security;
create policy "socios_todo" on cubo_fees for all to authenticated using (public.is_socio()) with check (public.is_socio());
grant select, insert, update on cubo_fees to authenticated;
grant select on cubo_fees to service_role;

-- Tarjeta internacional (paga 1.45% más de comisión). Se marca a mano en la venta.
alter table orders add column if not exists card_international boolean not null default false;
