-- EntreHilos: esquema inicial
-- Pedidos, clientes, catálogo con recetas, insumos, gastos, drops, escenarios del simulador.

create extension if not exists "pgcrypto";

-- ---------- Tipos ----------
create type item_stage as enum ('nuevo','confirmado','bordado','listo','empacado','entregado');
create type payment_status as enum ('pendiente','abono','pagado','cortesia');
create type delivery_method as enum ('pickup','delivery');
create type expense_scope as enum ('drop','producto','insumo','pedido','general');

-- ---------- Equipo ----------
-- Socios (usuarios del app) y artesanas (a quien se asignan piezas). Solo los socios inician sesión.
create table team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  role text not null default 'artesana' check (role in ('socio','artesana')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Drops ----------
create table drops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date,
  end_date date,
  goal_units int,
  status text not null default 'activo' check (status in ('planeado','activo','cerrado')),
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- Insumos ----------
create table materials (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'materia prima',
  unit text not null default 'unidad',
  unit_cost numeric(12,4) not null default 0,
  stock numeric(12,2) not null default 0,
  min_stock numeric(12,2) not null default 0,
  supplier text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- Productos (con receta) ----------
create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'tshirt',
  design text,
  drop_id uuid references drops(id) on delete set null,
  price numeric(12,2) not null default 0,
  labor_cost numeric(12,2) not null default 0,
  sizes text[] not null default '{}',
  stock int,                       -- null = hecho a pedido
  image_url text,
  cuanto_url text,
  description text,
  is_public boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table product_materials (
  product_id uuid not null references products(id) on delete cascade,
  material_id uuid not null references materials(id) on delete restrict,
  qty numeric(12,4) not null default 1,
  primary key (product_id, material_id)
);

-- Costo unitario calculado = labor + suma(qty * costo insumo)
create view product_costs with (security_invoker = true) as
select p.id as product_id,
       p.labor_cost + coalesce(sum(pm.qty * m.unit_cost), 0) as unit_cost
from products p
left join product_materials pm on pm.product_id = p.id
left join materials m on m.id = pm.material_id
group by p.id;

-- ---------- Clientes ----------
create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  instagram text,
  address text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- Pedidos ----------
create table orders (
  id uuid primary key default gen_random_uuid(),
  number serial unique,
  customer_id uuid references customers(id) on delete set null,
  drop_id uuid references drops(id) on delete set null,
  channel text default 'instagram',
  order_date date not null default current_date,
  due_date date,
  delivery_method delivery_method not null default 'pickup',
  pickup_point text,
  address text,
  payment_status payment_status not null default 'pendiente',
  payment_method text,
  amount_paid numeric(12,2) not null default 0,
  urgent boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  design text,
  size text,
  qty int not null default 1,
  unit_price numeric(12,2) not null default 0,
  unit_cost numeric(12,2),           -- foto del costo al crear el pedido
  stage item_stage not null default 'nuevo',
  blocked boolean not null default false,
  blocked_reason text,
  assigned_to uuid references team_members(id) on delete set null,
  notes text,
  stage_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table item_stage_log (
  id bigserial primary key,
  item_id uuid not null references order_items(id) on delete cascade,
  stage item_stage not null,
  changed_at timestamptz not null default now()
);

-- Bitácora de etapas (para medir tiempos de producción)
create or replace function set_stage_changed_at() returns trigger language plpgsql set search_path = public as $$
begin
  if new.stage is distinct from old.stage then
    new.stage_changed_at := now();
  end if;
  return new;
end $$;

create or replace function insert_stage_log() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into item_stage_log(item_id, stage) values (new.id, new.stage);
  end if;
  return null;
end $$;

create trigger order_items_stage_ts before update on order_items
  for each row execute function set_stage_changed_at();
create trigger order_items_stage_log after insert or update on order_items
  for each row execute function insert_stage_log();

-- ---------- Gastos ----------
create table expenses (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  concept text not null,
  supplier text,
  category text not null default 'otros',
  amount numeric(12,2) not null,
  quantity numeric(12,2),
  scope expense_scope not null default 'general',
  drop_id uuid references drops(id) on delete set null,
  product_id uuid references products(id) on delete set null,
  material_id uuid references materials(id) on delete set null,
  order_id uuid references orders(id) on delete set null,
  paid_by text not null default 'EntreHilos',
  reimbursed boolean not null default false,
  receipt_url text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- Simulador ----------
create table scenarios (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  drop_id uuid references drops(id) on delete set null,
  data jsonb not null,
  created_at timestamptz not null default now()
);

-- ---------- Índices ----------
create index on order_items(order_id);
create index on order_items(stage);
create index on orders(due_date);
create index on orders(customer_id);
create index on expenses(date);
create index on expenses(drop_id);

-- ---------- Seguridad (RLS) ----------
-- Solo usuarios autenticados (los socios) leen/escriben todo.
-- Los visitantes anónimos solo ven productos públicos activos (catálogo /tienda).
do $$
declare t text;
begin
  foreach t in array array['team_members','drops','materials','products','product_materials','customers','orders','order_items','item_stage_log','expenses','scenarios'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "socios_todo" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

create policy "catalogo_publico" on products for select to anon using (is_public and active);
create policy "drops_publicos" on drops for select to anon using (true);

-- Recibos y fotos de productos
insert into storage.buckets (id, name, public) values ('receipts','receipts', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('products','products', true) on conflict do nothing;

create policy "socios_recibos" on storage.objects for all to authenticated
  using (bucket_id in ('receipts','products')) with check (bucket_id in ('receipts','products'));
-- El bucket 'products' es público: sus fotos se sirven por URL sin necesitar política de lectura.
