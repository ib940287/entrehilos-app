-- Producción para stock (sin clienta): sus piezas suman al inventario del producto al terminar
alter table orders add column for_stock boolean not null default false;
create index on orders(for_stock);
