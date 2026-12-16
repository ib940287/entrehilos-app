-- Regla de Ibrahim: nombre, tallas/colores y descripción de los productos, todo en minúscula.
-- Amplía el trigger de 0029 y pasa a minúscula las tallas guardadas en stock y en pedidos.
create or replace function public.products_lowercase_name() returns trigger
language plpgsql set search_path = public as $$
begin
  new.name := lower(new.name);
  new.design := lower(new.design);
  new.description := lower(new.description);
  new.sizes := (select coalesce(array_agg(lower(s) order by i), '{}') from unnest(new.sizes) with ordinality t(s, i));
  return new;
end $$;

create or replace trigger products_lowercase_name before insert or update of name, design, description, sizes on products
  for each row execute function public.products_lowercase_name();

create or replace function public.lowercase_size() returns trigger
language plpgsql set search_path = public as $$
begin
  new.size := lower(new.size);
  return new;
end $$;

create or replace trigger product_stock_lowercase_size before insert or update of size on product_stock
  for each row execute function public.lowercase_size();
create or replace trigger order_items_lowercase_size before insert or update of size on order_items
  for each row execute function public.lowercase_size();

-- Datos: primero el stock (para que el cambio de products.sizes no deje filas viejas en mayúscula).
update product_stock set size = lower(size) where size <> lower(size);
update order_items set size = lower(size) where size <> lower(size);
update products set description = lower(description), sizes = sizes
 where description <> lower(description) or sizes::text <> lower(sizes::text);
