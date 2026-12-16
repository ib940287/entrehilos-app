-- Regla de Ibrahim: los nombres de productos van siempre en minúscula, sin importar dónde se creen o editen.
create or replace function public.products_lowercase_name() returns trigger
language plpgsql set search_path = public as $$
begin
  new.name := lower(new.name);
  new.design := lower(new.design);
  return new;
end $$;

create or replace trigger products_lowercase_name before insert or update of name, design on products
  for each row execute function public.products_lowercase_name();

update products set name = lower(name), design = lower(design)
 where name <> lower(name) or design <> lower(design);
