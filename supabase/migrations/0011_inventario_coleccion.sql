-- Inventario más cercano a la operación:
--   * Colección EntreHilos: diseños que se hacen en cantidad para tener en stock, con stock POR TALLA.
--   * Custom made: bases para pedidos únicos (t-shirt, tank, totes, prenda propia…). No llevan stock.
-- products.stock se mantiene como el TOTAL de la colección (lo calcula la base) para que la tienda,
-- el pop-up y los reportes sigan funcionando igual; para custom queda en null.

alter table products add column line text not null default 'custom'
  check (line in ('coleccion', 'custom'));

create table product_stock (
  product_id uuid not null references products(id) on delete cascade,
  size text not null,
  qty int not null default 0 check (qty >= 0),
  primary key (product_id, size)
);

alter table product_stock enable row level security;
create policy "socios_todo" on product_stock for all to authenticated
  using (public.is_socio()) with check (public.is_socio());
grant select, insert, update, delete on product_stock to authenticated;

-- ---------- Datos: lo que ya había ----------
-- Las carteras de beads son piezas ya hechas: van a Colección con su stock actual.
update products set line = 'coleccion', sizes = array['única'] where kind = 'cartera';
insert into product_stock (product_id, size, qty)
select id, 'única', coalesce(stock, 0) from products where kind = 'cartera';

-- Todo lo demás son bases de custom made: sin stock.
update products set line = 'custom', stock = null where kind <> 'cartera';

-- ---------- Datos: la Colección EntreHilos (como está en Cuanto) ----------
with base as (
  select
    (select id from products where name = 'T-shirt regular fit' limit 1) as tee,
    (select id from products where name = 'Tank top' limit 1) as tank
), nuevos (name, kind, design, price, sizes, cuanto_url, base_kind) as (
  values
    ('Palmerita · T-shirt', 'tshirt', 'palmerita', 48, array['regular fit', 'oversize fit'], 'https://cuanto.app/entrehilos/p/3881ec', 'tee'),
    ('Panamá · T-shirt',    'tshirt', 'panamá',    50, array['regular fit', 'oversize fit'], 'https://cuanto.app/entrehilos/p/f23bbb', 'tee'),
    ('Panamá · Tank top',   'tank',   'panamá',    45, array['S', 'M', 'L'],                 'https://cuanto.app/entrehilos/p/325abc', 'tank'),
    ('Vida · T-shirt',      'tshirt', 'vida',      45, array['regular fit', 'oversize fit'], 'https://cuanto.app/entrehilos/p/fc5df6', 'tee')
), ins as (
  insert into products (name, kind, design, price, labor_cost, sizes, stock, cuanto_url, is_public, active, line)
  select n.name, n.kind, n.design, n.price,
         coalesce((select labor_cost from products p where p.id = case n.base_kind when 'tee' then b.tee else b.tank end), 0),
         n.sizes, 0, n.cuanto_url, true, true, 'coleccion'
  from nuevos n cross join base b
  where not exists (select 1 from products p where p.name = n.name)
  returning id, name, sizes, kind
), stock_rows as (
  insert into product_stock (product_id, size, qty)
  select i.id, s, 0 from ins i, unnest(i.sizes) s
  returning product_id
)
-- La receta de costo se copia de su prenda base (se puede ajustar después en el producto).
insert into product_materials (product_id, material_id, qty)
select i.id, pm.material_id, pm.qty
from ins i cross join base b
join product_materials pm on pm.product_id = case when i.kind = 'tank' then b.tank else b.tee end
on conflict do nothing;

-- ---------- Reglas automáticas ----------
-- Total de la colección = suma de sus tallas.
create or replace function public.recompute_product_stock() returns trigger
language plpgsql set search_path = public as $$
declare pid uuid;
begin
  if tg_op = 'DELETE' then pid := old.product_id; else pid := new.product_id; end if;
  update products p
     set stock = case when p.line = 'coleccion'
                      then (select coalesce(sum(qty), 0) from product_stock where product_id = pid)
                      else null end
   where p.id = pid;
  return null;
end $$;

create trigger product_stock_total after insert or update or delete on product_stock
  for each row execute function public.recompute_product_stock();

-- Al crear/editar un producto: la colección tiene una fila por talla; custom no lleva stock.
create or replace function public.sync_product_sizes() returns trigger
language plpgsql set search_path = public as $$
declare tallas text[];
begin
  if new.line = 'coleccion' then
    tallas := case when cardinality(new.sizes) = 0 then array['única'] else new.sizes end;
    insert into product_stock (product_id, size, qty)
    select new.id, s, 0 from unnest(tallas) s
    on conflict do nothing;
    -- Tallas que se quitaron: solo se borran si ya no hay piezas.
    delete from product_stock where product_id = new.id and qty = 0 and not (size = any (tallas));
    update products set stock = (select coalesce(sum(qty), 0) from product_stock where product_id = new.id)
     where id = new.id and stock is distinct from (select coalesce(sum(qty), 0) from product_stock where product_id = new.id);
  else
    delete from product_stock where product_id = new.id;
    update products set stock = null where id = new.id and stock is not null;
  end if;
  return null;
end $$;

create trigger products_sync_sizes after insert or update of line, sizes on products
  for each row execute function public.sync_product_sizes();

-- Sumar/restar piezas de una talla (ventas, producción para stock, ventas borradas).
-- Para custom no hace nada. Sin talla: usa la primera talla del producto.
create or replace function public.adjust_stock(p_product uuid, p_size text, p_delta int) returns void
language plpgsql security invoker set search_path = public as $$
declare v_line text; v_sizes text[]; v_size text;
begin
  select line, sizes into v_line, v_sizes from products where id = p_product;
  if v_line is distinct from 'coleccion' or p_delta = 0 then return; end if;
  v_size := nullif(trim(coalesce(p_size, '')), '');
  if v_size is null then v_size := coalesce(v_sizes[1], 'única'); end if;
  insert into product_stock (product_id, size, qty) values (p_product, v_size, greatest(0, p_delta))
  on conflict (product_id, size) do update set qty = greatest(0, product_stock.qty + p_delta);
end $$;

revoke all on function public.adjust_stock(uuid, text, int) from public, anon;
grant execute on function public.adjust_stock(uuid, text, int) to authenticated;
