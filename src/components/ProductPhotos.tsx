"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image-resize";
import { toast } from "./toast";
import { addProductPhotos, movePhoto, removeProductPhoto, setMainPhoto, setPhotoVariant } from "@/app/(app)/catalogo/actions";

const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Fotos de un producto: la principal (tarjetas, carrito, correos) y la galería que se ve en su página
 * de la tienda. Se pueden elegir varias a la vez; cada una se achica en el navegador y se sube directo
 * al bucket (una por una), así nunca choca con el límite de 4.5 MB de Vercel.
 */
export function ProductPhotos({ productId, main, gallery, colors = [], colorPhotos = {} }: {
  productId: string; main: string | null; gallery: string[];
  /** Colores de la pieza (sus variantes que no son tallas). Si hay, cada foto se puede amarrar a uno. */
  colors?: string[]; colorPhotos?: Record<string, string>;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const photos = [...(main ? [main] : []), ...gallery];
  const colorOf = (u: string) => colors.find((c) => colorPhotos[c] === u) ?? "";

  async function upload(files: File[]) {
    if (!files.length) return;
    setPreviews(files.map((f) => URL.createObjectURL(f)));
    const supabase = createClient();
    const urls: string[] = [];
    const skipped: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setBusy(`Subiendo ${i + 1} de ${files.length}…`);
        const { blob, ext, width } = await shrinkImage(files[i]);
        if (width === null && /heic|heif/i.test(`${files[i].type} ${files[i].name}`)) { skipped.push(`${files[i].name} (HEIC: expórtala como JPG)`); continue; }
        if (blob.size > MAX_BYTES) { skipped.push(`${files[i].name} (muy pesada)`); continue; }
        const path = `productos/${productId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("products").upload(path, blob, { contentType: blob.type || undefined, cacheControl: "31536000" });
        if (error) throw error;
        urls.push(supabase.storage.from("products").getPublicUrl(path).data.publicUrl);
      }
      if (urls.length) {
        setBusy("Guardando…");
        const res = await addProductPhotos(productId, urls);
        if (res && "error" in res) return toast(res.error, "error");
        toast(urls.length === 1 ? "Foto agregada" : `${urls.length} fotos agregadas`);
      }
      if (skipped.length) toast(`No se subieron: ${skipped.join(", ")}`, "error");
      router.refresh();
    } catch (err) {
      toast(`No se pudo subir: ${(err as Error)?.message ?? "revisa tu conexión"}`, "error");
    } finally {
      setBusy(null);
      setPreviews([]);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function run(label: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(label);
    try {
      const res = await fn();
      if (res && typeof res === "object" && "error" in res) return toast(String((res as { error: string }).error), "error");
      toast(ok);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const btn = "rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-tinta shadow hover:bg-white disabled:opacity-40";

  return (
    <div aria-busy={!!busy} className={busy ? "pointer-events-none opacity-70" : ""}>
      <div className="flex flex-wrap gap-3">
        {photos.map((u, n) => {
          const g = n - (main ? 1 : 0); // posición dentro de la galería (-1 = principal)
          return (
            <div key={u} className="w-28 shrink-0">
            <figure className="relative h-36 w-28 overflow-hidden rounded-2xl ring-1 ring-black/10">
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del admin */}
              <img src={u} alt={`Foto ${n + 1}`} className="h-full w-full object-cover" />
              {g < 0 ? (
                <span className="absolute left-1.5 top-1.5 rounded-full bg-fucsia px-2 py-0.5 text-[11px] font-medium text-white">Principal</span>
              ) : (
                <div className="absolute inset-x-1.5 top-1.5 flex justify-between">
                  <button type="button" className={btn} disabled={g === 0} onClick={() => run("Moviendo…", () => movePhoto(productId, u, -1), "Orden cambiado")} aria-label="Mover antes">←</button>
                  <button type="button" className={btn} disabled={g === gallery.length - 1} onClick={() => run("Moviendo…", () => movePhoto(productId, u, 1), "Orden cambiado")} aria-label="Mover después">→</button>
                </div>
              )}
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1">
                {g >= 0 && <button type="button" className={btn} onClick={() => run("Guardando…", () => setMainPhoto(productId, u), "Foto principal cambiada")}>★ principal</button>}
                <button type="button" className={`${btn} ml-auto text-red-600`}
                  onClick={() => { if (confirm("¿Quitar esta foto del producto?")) run("Quitando…", () => removeProductPhoto(productId, u), "Foto quitada"); }}>quitar</button>
              </div>
            </figure>
            {colors.length > 0 && (
              <select
                aria-label={`Color de la foto ${n + 1}`}
                value={colorOf(u)}
                onChange={(e) => run("Guardando…", () => setPhotoVariant(productId, u, e.target.value || null), e.target.value ? `Foto amarrada a ${e.target.value}` : "Foto sin color")}
                className={`mt-1.5 w-full rounded-full border px-2 py-1 text-[11px] ${colorOf(u) ? "border-fucsia bg-fucsia-50 text-tinta" : "border-black/15 bg-white text-gris"}`}
              >
                <option value="">Sin color</option>
                {colors.map((c) => <option key={c} value={c}>{c}{colorPhotos[c] && colorPhotos[c] !== u ? " (cambiar)" : ""}</option>)}
              </select>
            )}
            </div>
          );
        })}
        {previews.map((u) => (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa local mientras sube
          <img key={u} src={u} alt="" className="h-36 w-28 shrink-0 rounded-2xl object-cover opacity-50" />
        ))}
        <label className="flex h-36 w-28 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-fucsia/30 bg-fucsia-50/50 p-2 text-center text-xs text-fucsia">
          <span className="text-2xl">+</span>
          <span className="font-medium">{busy ?? "Agregar fotos"}</span>
          <span className="text-gris">puedes elegir varias</span>
          <input ref={inputRef} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => upload([...(e.target.files ?? [])])} />
        </label>
      </div>
      <p className="mt-2 text-xs text-gris">La principal sale en la tienda, el carrito y los correos. Todas salen en la galería de la página del producto, en este orden.</p>
      {colors.length > 0 && (
        <p className="mt-1 text-xs text-gris">
          Elige el color de cada foto: en la tienda, cuando la clienta toca ese color, la galería salta a su foto (y esa foto sale en su carrito).
          {colors.some((c) => !colorPhotos[c] || !photos.includes(colorPhotos[c])) && <> Sin foto todavía: {colors.filter((c) => !colorPhotos[c] || !photos.includes(colorPhotos[c])).join(", ")}.</>}
        </p>
      )}
    </div>
  );
}
