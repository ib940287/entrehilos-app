-- Fotos de clientas: también se puede guardar solo el link de un post o reel de Instagram (se muestra como embed).
alter table customer_photos add column if not exists instagram_url text;
alter table customer_photos alter column image_url drop not null;
alter table customer_photos add constraint customer_photos_foto_o_link check (image_url is not null or instagram_url is not null);
