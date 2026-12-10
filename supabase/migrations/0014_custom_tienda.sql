-- Fotos de referencia que suben las clientas para su bordado custom (las sube el servidor).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('custom-refs', 'custom-refs', true, 6291456, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;
