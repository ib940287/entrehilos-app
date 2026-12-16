-- Foto amarrada a cada color (o variante) de una pieza: {"red fringe": "<url>", "fucsia fringe": "<url>"}.
-- Las URLs son fotos que ya están en image_url o gallery. En la tienda, al elegir el color, la galería salta a su foto.
alter table products add column if not exists variant_photos jsonb not null default '{}'::jsonb;
