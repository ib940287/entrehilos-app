-- Base de correos de la tienda: quien deja su correo en el pop-up recibe un código de 10%
-- para su primer pedido (un solo uso). Solo el servidor (llave secreta) escribe aquí desde la tienda;
-- los socios lo ven en /suscriptores.
create table if not exists subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  phone text,
  source text not null default 'popup',
  discount_code text not null unique,
  code_used_at timestamptz,
  code_order_id uuid references orders(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table subscribers enable row level security;
create policy "socios_todo" on subscribers for all to authenticated using (public.is_socio()) with check (public.is_socio());
grant select, insert, update, delete on subscribers to authenticated;
grant select, insert, update on subscribers to service_role;
