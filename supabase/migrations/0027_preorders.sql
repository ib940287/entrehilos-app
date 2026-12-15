-- Pre-orders: piezas de la Colección que se venden en la tienda antes de tenerlas hechas.
-- preorder = se puede comprar sin stock (no descuenta inventario); preorder_date = entrega estimada (opcional).
alter table products add column if not exists preorder boolean not null default false;
alter table products add column if not exists preorder_date date;
