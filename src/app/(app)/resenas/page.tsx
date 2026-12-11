import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "@/components/ActionForm";
import { Empty, PageHeader, Tabs } from "@/components/ui";
import { todayISO } from "@/lib/format";
import { PhotoUploader } from "./PhotoUploader";
import { HeroVideoUploader } from "./HeroVideoUploader";
import { addInstagramPost, deletePhoto, deleteReview, saveReview, togglePhoto, updatePhoto } from "./actions";

type Photo = {
  id: string; image_url: string | null; instagram_url: string | null; customer_name: string | null; instagram: string | null; caption: string | null;
  product_id: string | null; published: boolean; featured: boolean; sort: number;
};
type Review = {
  id: string; author_name: string; location: string | null; rating: number; body: string; product_id: string | null;
  photo_id: string | null; review_date: string; published: boolean; featured: boolean;
};
type Opt = { id: string; name: string };

function Thumb({ src, className = "" }: { src: string; className?: string }) {
  const ok = /^https:\/\/[^/]+\.supabase\.co\//.test(src);
  return (
    <div className={`relative overflow-hidden bg-fucsia-50 ${className}`}>
      {ok ? <Image src={src} alt="" fill sizes="200px" className="object-cover" /> : <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />}
    </div>
  );
}

function ReviewFields({ r, products, photos }: { r?: Review; products: Opt[]; photos: (Photo & { label: string })[] }) {
  return (
    <>
      <input name="author_name" required defaultValue={r?.author_name} placeholder="Nombre (como se mostrará)" className="input" />
      <input name="location" defaultValue={r?.location ?? ""} placeholder="Ciudad o detalle (opcional)" className="input" />
      <textarea name="body" required defaultValue={r?.body} rows={4} placeholder="Lo que dijo la clienta" className="input md:col-span-2" />
      <select name="rating" defaultValue={String(r?.rating ?? 5)} className="input">
        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}{"☆".repeat(5 - n)} ({n})</option>)}
      </select>
      <input name="review_date" type="date" defaultValue={r?.review_date ?? todayISO()} className="input" />
      <select name="product_id" defaultValue={r?.product_id ?? ""} className="input">
        <option value="">Pieza (opcional)</option>
        {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <select name="photo_id" defaultValue={r?.photo_id ?? ""} className="input">
        <option value="">Foto de la clienta (opcional)</option>
        {photos.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={r?.published ?? true} className="h-4 w-4 accent-fucsia" /> Publicada en la tienda</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={r?.featured ?? false} className="h-4 w-4 accent-fucsia" /> Destacar (sale primero en el inicio)</label>
    </>
  );
}

export default async function ResenasPage({ searchParams }: PageProps<"/resenas">) {
  const { ver } = await searchParams;
  const tab = ver === "reviews" ? "reviews" : ver === "portada" ? "portada" : "fotos";
  const supabase = await createClient();
  const [{ data: ph }, { data: rv }, { data: pr }, { data: hv }] = await Promise.all([
    supabase.from("customer_photos").select("id,image_url,instagram_url,customer_name,instagram,caption,product_id,published,featured,sort").order("featured", { ascending: false }).order("sort").order("created_at", { ascending: false }),
    supabase.from("reviews").select("id,author_name,location,rating,body,product_id,photo_id,review_date,published,featured").order("featured", { ascending: false }).order("review_date", { ascending: false }),
    supabase.from("products").select("id,name").eq("active", true).order("name"),
    supabase.from("shop_settings").select("value").eq("key", "hero_video").maybeSingle(),
  ]);
  const heroVideo = (hv?.value as string | null) ?? null;
  const photos = (ph ?? []) as Photo[];
  const reviews = (rv ?? []) as Review[];
  const products = (pr ?? []) as Opt[];
  const productName = (id: string | null) => products.find((p) => p.id === id)?.name;
  const photoOpts = photos.map((p, i) => ({ ...p, label: `${p.customer_name ?? p.instagram ?? "Foto"}${productName(p.product_id) ? ` · ${productName(p.product_id)}` : ""} (#${photos.length - i})` }));

  return (
    <div>
      <PageHeader
        title="Clientas"
        subtitle="fotos y reseñas que salen en la tienda"
        action={<a href="/clientas" target="_blank" className="btn-secondary btn-sm">Ver página pública ↗</a>}
      />
      <Tabs
        current={tab}
        tabs={[
          { key: "fotos", label: "Fotos", href: "/resenas", count: photos.length },
          { key: "reviews", label: "Reseñas", href: "/resenas?ver=reviews", count: reviews.length },
          { key: "portada", label: "Video portada", href: "/resenas?ver=portada" },
        ]}
      />

      {tab === "portada" && (
        <div className="card p-5"><HeroVideoUploader current={heroVideo} /></div>
      )}

      {tab === "portada" ? null : tab === "fotos" ? (
        <>
          <details className="card mb-6 p-5" open={photos.length === 0}>
            <summary className="cursor-pointer font-medium text-fucsia">+ Subir fotos de clientas</summary>
            <div className="mt-4"><PhotoUploader products={products} /></div>
          </details>
          <details className="card mb-6 p-5">
            <summary className="cursor-pointer font-medium text-fucsia">+ Pegar posts o reels de Instagram</summary>
            <ActionForm action={addInstagramPost} success="Agregado a seen on u" resetOnSuccess className="mt-4 grid gap-3 md:grid-cols-2">
              <textarea name="links" required rows={3} placeholder="https://www.instagram.com/reel/… (puedes pegar varios, uno por línea)" className="input md:col-span-2" />
              <input name="customer_name" placeholder="Nombre de la clienta (opcional)" className="input" />
              <input name="instagram" placeholder="@instagram de la clienta" className="input" />
              <select name="product_id" defaultValue="" className="input">
                <option value="">Pieza que lleva (opcional)</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input name="caption" placeholder="Frase corta (opcional)" className="input" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked className="h-4 w-4 accent-fucsia" /> Publicado en la tienda</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" className="h-4 w-4 accent-fucsia" /> Destacar (sale primero)</label>
              <p className="text-xs text-gris md:col-span-2">El post o reel tiene que ser de una cuenta pública. En la tienda sale dentro de la tarjeta y el video se ve ahí mismo.</p>
              <button className="btn-primary md:w-fit">Agregar</button>
            </ActionForm>
          </details>
          {photos.length === 0 ? (
            <Empty>Aún no hay fotos. Sube las fotos que las clientas te mandaron (con su permiso) y aparecerán en la tienda: en la página Clientas y en la cinta del inicio.</Empty>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {photos.map((p) => (
                <div key={p.id} className={`card overflow-hidden ${p.published ? "" : "opacity-60"}`}>
                  {p.image_url ? <Thumb src={p.image_url} className="aspect-[4/5]" /> : (
                    <a href={p.instagram_url ?? "#"} target="_blank" rel="noreferrer" className="flex aspect-[4/5] flex-col items-center justify-center gap-1 bg-gradient-to-br from-fucsia-50 to-lavanda-50 text-center text-sm text-fucsia">
                      <span className="text-2xl">▶</span>Post de Instagram ↗
                    </a>
                  )}
                  <div className="space-y-2 p-3">
                    <div className="truncate text-sm font-medium">{p.customer_name ?? (p.instagram ? `@${p.instagram}` : "Sin nombre")}</div>
                    <div className="truncate text-xs text-gris">{productName(p.product_id) ?? "Sin pieza"}</div>
                    <div className="flex flex-wrap gap-1">
                      <ActionForm action={togglePhoto.bind(null, p.id, "published", !p.published)} success={p.published ? "Oculta de la tienda" : "Publicada"}>
                        <button className={`chip ${p.published ? "bg-lima-50 text-lima-700 ring-lima/40" : "bg-black/5 text-gris ring-black/10"}`}>{p.published ? "✓ Publicada" : "Oculta"}</button>
                      </ActionForm>
                      <ActionForm action={togglePhoto.bind(null, p.id, "featured", !p.featured)} success={p.featured ? "Ya no es destacada" : "Destacada"}>
                        <button className={`chip ${p.featured ? "bg-fucsia-50 text-fucsia ring-fucsia/30" : "bg-black/5 text-gris ring-black/10"}`}>{p.featured ? "★ Destacada" : "☆ Destacar"}</button>
                      </ActionForm>
                    </div>
                    <details>
                      <summary className="cursor-pointer text-xs text-fucsia">Editar</summary>
                      <ActionForm
                        action={updatePhoto.bind(null, p.id)}
                        success="Foto actualizada"
                        alt={{ delete: { action: deletePhoto.bind(null, p.id), success: "Foto eliminada", confirm: "¿Eliminar esta foto? También se borra de la tienda." } }}
                        className="mt-2 space-y-2"
                      >
                        <input name="customer_name" defaultValue={p.customer_name ?? ""} placeholder="Nombre" className="input" />
                        <input name="instagram" defaultValue={p.instagram ?? ""} placeholder="@instagram" className="input" />
                        <select name="product_id" defaultValue={p.product_id ?? ""} className="input">
                          <option value="">Pieza (opcional)</option>
                          {products.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                        </select>
                        <input name="caption" defaultValue={p.caption ?? ""} placeholder="Frase corta" className="input" />
                        <input name="sort" inputMode="numeric" defaultValue={p.sort || ""} placeholder="Orden (1 = primero)" className="input" />
                        <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="published" defaultChecked={p.published} className="accent-fucsia" /> Publicada</label>
                        <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="featured" defaultChecked={p.featured} className="accent-fucsia" /> Destacada</label>
                        <div className="flex gap-2">
                          <button className="btn-primary btn-sm">Guardar</button>
                          <button name="intent" value="delete" className="btn-ghost btn-sm text-red-600">Eliminar</button>
                        </div>
                      </ActionForm>
                    </details>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <details className="card mb-6 p-5" open={reviews.length === 0}>
            <summary className="cursor-pointer font-medium text-fucsia">+ Nueva reseña</summary>
            <ActionForm action={saveReview.bind(null, null)} success="Reseña agregada" resetOnSuccess className="mt-4 grid gap-2 md:grid-cols-2">
              <ReviewFields products={products} photos={photoOpts} />
              <button className="btn-primary md:col-span-2 md:w-fit">Guardar</button>
            </ActionForm>
          </details>
          {reviews.length === 0 ? (
            <Empty>Aún no hay reseñas. Copia aquí los mensajes bonitos que te mandan las clientas por WhatsApp o Instagram.</Empty>
          ) : (
            <div className="space-y-2">
              {reviews.map((r) => (
                <details key={r.id} className={`card ${r.published ? "" : "opacity-60"}`}>
                  <summary className="flex cursor-pointer items-start gap-3 p-4">
                    {r.photo_id && photos.find((p) => p.id === r.photo_id)?.image_url && <Thumb src={photos.find((p) => p.id === r.photo_id)!.image_url!} className="h-12 w-12 shrink-0 rounded-full" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium">{r.author_name}</span>
                        <span className="text-fucsia">{"★".repeat(r.rating)}</span>
                        {r.featured && <span className="chip bg-fucsia-50 text-fucsia ring-fucsia/30">Destacada</span>}
                        {!r.published && <span className="chip bg-black/5 text-gris ring-black/10">Oculta</span>}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-gris">{r.body}</p>
                    </div>
                  </summary>
                  <ActionForm
                    action={saveReview.bind(null, r.id)}
                    success="Reseña actualizada"
                    alt={{ delete: { action: deleteReview.bind(null, r.id), success: "Reseña eliminada", confirm: `¿Eliminar la reseña de ${r.author_name}?` } }}
                    className="grid gap-2 border-t border-black/5 p-4 md:grid-cols-2"
                  >
                    <ReviewFields r={r} products={products} photos={photoOpts} />
                    <div className="flex gap-2 md:col-span-2">
                      <button className="btn-primary btn-sm">Guardar</button>
                      <button name="intent" value="delete" className="btn-ghost btn-sm text-red-600">Eliminar</button>
                    </div>
                  </ActionForm>
                </details>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
