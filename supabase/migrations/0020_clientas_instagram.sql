-- Aplicada en la base (2026-12-11). El app ya no usa instagram_url (se quitaron los embeds); la columna queda sin uso.
alter table customer_photos add column if not exists instagram_url text;
alter table customer_photos alter column image_url drop not null;
alter table customer_photos add constraint customer_photos_foto_o_link check (image_url is not null or instagram_url is not null);
