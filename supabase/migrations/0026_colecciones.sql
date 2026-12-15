-- Colecciones de la tienda: vida, panamá (panamá, palmera, coco, patacón…) y xmas.
-- Solo aplica a productos de la Colección (line = 'coleccion'); null = sin colección ("más piezas").
alter table products add column if not exists collection text
  check (collection in ('vida', 'panama', 'xmas'));

update products p set collection = 'xmas'
  from drops d where d.id = p.drop_id and d.name ilike '%xmas%' and p.collection is null;
update products set collection = 'vida' where collection is null and design ilike 'vida%';
update products set collection = 'panama'
  where collection is null and line = 'coleccion'
    and (design ilike 'panam%' or design ilike 'palm%' or design ilike 'coco%' or design ilike 'patac%');
