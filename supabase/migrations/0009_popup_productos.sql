-- Productos que se llevan a cada pop-up (no siempre va todo el inventario).
-- Lo agotado no se quita: se muestra con el tag "Sold out" en la vitrina.
create table popup_products (
  popup_id uuid not null references popups(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (popup_id, product_id)
);
create index on popup_products(product_id);

alter table popup_products enable row level security;
create policy "socios_todo" on popup_products for all to authenticated
  using (public.is_socio()) with check (public.is_socio());
grant select, insert, update, delete on popup_products to authenticated;

-- Los pop-ups que ya existían seguían mostrando todo el catálogo activo: se les deja así.
insert into popup_products (popup_id, product_id)
select pu.id, pr.id from popups pu cross join products pr where pr.active
on conflict do nothing;
