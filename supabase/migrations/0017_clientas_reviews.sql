-- Fotos de clientas usando sus piezas (UGC) y reseñas, para la tienda pública.
-- Los socios las suben desde /resenas (admin); la tienda solo ve las publicadas.

create table customer_photos (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  width int,
  height int,
  customer_name text,          -- nombre o apodo que la clienta aprobó mostrar
  instagram text,              -- @usuario, sin la arroba
  caption text,
  product_id uuid references products(id) on delete set null,
  published boolean not null default true,  -- la clienta aprobó publicarla
  featured boolean not null default false,  -- sale primero en el carrusel del inicio
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  location text,
  rating smallint not null default 5 check (rating between 1 and 5),
  body text not null,
  product_id uuid references products(id) on delete set null,
  photo_id uuid references customer_photos(id) on delete set null,
  review_date date not null default current_date,
  published boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now()
);

create index on customer_photos(published, featured, sort);
create index on reviews(published, featured, review_date);

alter table customer_photos enable row level security;
alter table reviews enable row level security;

create policy "socios_todo" on customer_photos for all to authenticated using (public.is_socio()) with check (public.is_socio());
create policy "socios_todo" on reviews for all to authenticated using (public.is_socio()) with check (public.is_socio());
create policy "clientas_publico" on customer_photos for select to anon using (published);
create policy "reviews_publico" on reviews for select to anon using (published);

grant select, insert, update, delete on customer_photos, reviews to authenticated;
grant select on customer_photos, reviews to anon;
