-- Varias fotos por producto: image_url sigue siendo la principal (tarjetas, carrito, correos);
-- gallery guarda las fotos extra (URLs públicas del bucket products, carpeta productos/<id>/) en orden.
alter table products add column if not exists gallery text[] not null default '{}';
