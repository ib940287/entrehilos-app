"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cart } from "@/lib/cart";
import { EMBROIDERY_SIZES } from "@/lib/constants";
import { money } from "@/lib/format";
import { uploadReferencePhoto } from "./actions";

/** Custom: talla de la prenda, tamaño del bordado (precio fijo), idea y foto de referencia. */
export function CustomizeForm({ product, sizes }: { product: { id: string; name: string; image_url: string | null }; sizes: string[] }) {
  const router = useRouter();
  const pickSize = sizes.length > 1;
  const [size, setSize] = useState<string | null>(pickSize ? null : sizes[0] ?? null);
  const [emb, setEmb] = useState<string>(EMBROIDERY_SIZES[0].key);
  const [idea, setIdea] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const price = EMBROIDERY_SIZES.find((e) => e.key === emb)!.price;

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true); setError(null);
    const fd = new FormData(); fd.set("photo", f);
    try {
      const r = await uploadReferencePhoto(fd);
      if ("error" in r) setError(r.error); else setPhoto(r.url);
    } catch { setError("No pudimos subir la foto. Intenta de nuevo."); }
    setUploading(false);
    e.target.value = "";
  }

  function add(go: boolean) {
    if (pickSize && !size) { setError("Elige la talla."); return; }
    if (!idea.trim() && !photo) { setError("Cuéntanos tu idea o sube una foto de referencia."); return; }
    setError(null);
    cart.addCustom(product.id, size, { embroidery: emb, idea: idea.trim(), photo });
    if (go) router.push("/tienda/checkout");
    else { setAdded(true); setIdea(""); setPhoto(null); }
  }

  const tab = (on: boolean) => `pb-0.5 text-sm uppercase tracking-wide ${on ? "border-b border-tinta text-tinta" : "text-gris"}`;

  return (
    <div className="space-y-5">
      {pickSize && (
        <div>
          <div className="mb-2 text-sm">Talla</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {sizes.map((s) => <button key={s} type="button" onClick={() => setSize(s)} className={tab(size === s)}>{s}</button>)}
          </div>
        </div>
      )}

      <div>
        <div className="mb-2 text-sm">Tamaño del bordado</div>
        <div className="grid grid-cols-3 gap-2">
          {EMBROIDERY_SIZES.map((e) => (
            <button key={e.key} type="button" onClick={() => setEmb(e.key)}
              className={`border px-2 py-3 text-center ${emb === e.key ? "border-tinta bg-tinta text-white" : "border-black/20"}`}>
              <div className="text-sm">{e.label}</div>
              <div className={`text-xs ${emb === e.key ? "text-white/80" : "text-gris"}`}>{money(e.price, 0)}</div>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-gris">El precio incluye la prenda.</p>
      </div>

      <div>
        <label htmlFor="idea" className="mb-2 block text-sm">Tu idea</label>
        <textarea id="idea" rows={3} value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={1000}
          placeholder="Qué quieres bordar, colores, dónde va (pecho, espalda, manga…)" className="shop-field" />
        <div className="mt-2 flex items-center gap-3">
          {photo ? (
            <>
              <img src={photo} alt="Referencia" className="h-16 w-16 object-cover" />
              <button type="button" className="text-sm text-gris underline" onClick={() => setPhoto(null)}>Quitar foto</button>
            </>
          ) : (
            <label className="cursor-pointer text-sm underline underline-offset-4">
              {uploading ? "Subiendo foto…" : "📎 Subir foto de referencia (opcional)"}
              <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={onPhoto} />
            </label>
          )}
        </div>
      </div>

      {error && <p className="bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="space-y-3">
        <button type="button" className="shop-btn-outline" disabled={uploading} onClick={() => add(false)}>Agregar al carrito · {money(price, 0)}</button>
        <button type="button" className="shop-btn" disabled={uploading} onClick={() => add(true)}>Comprar ahora</button>
      </div>
      <p className="text-xs text-gris">Te escribimos para confirmar el diseño antes de bordar. Las piezas custom no tienen devolución.</p>

      {added && (
        <div className="fixed inset-0 z-40 flex items-start justify-center bg-black/30 px-4 pt-20" onClick={() => setAdded(false)}>
          <div className="w-full max-w-sm bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-sm"><span>✓ ¡Agregado!</span><button type="button" aria-label="Cerrar" onClick={() => setAdded(false)} className="text-lg">×</button></div>
            <div className="mt-4 text-sm"><span className="font-serif font-bold">{product.name}</span> · bordado {EMBROIDERY_SIZES.find((e) => e.key === emb)!.label.toLowerCase()} · {money(price)}</div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Link href="/tienda/carrito" className="shop-btn-outline">Carrito</Link>
              <Link href="/tienda/checkout" className="shop-btn">Finalizar compra</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
