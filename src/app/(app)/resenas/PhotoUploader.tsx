"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image-resize";
import { toast } from "@/components/toast";
import { addPhotos } from "./actions";

type Opt = { id: string; name: string };

/**
 * Sube varias fotos de clientas a la vez. Cada foto se achica en el celular antes de subirse
 * (carga rápido en la tienda y no choca con el límite de tamaño del servidor).
 */
export function PhotoUploader({ products }: { products: Opt[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  // Libera las vistas previas al salir de la página.
  const previewsRef = useRef<string[]>([]);
  useEffect(() => () => previewsRef.current.forEach((u) => URL.revokeObjectURL(u)), []);

  function pick(list: File[]) {
    previewsRef.current.forEach((u) => URL.revokeObjectURL(u));
    previewsRef.current = list.map((f) => URL.createObjectURL(f));
    setFiles(list);
    setPreviews(previewsRef.current);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!files.length) return toast("Elige al menos una foto.", "error");
    const fd = new FormData(e.currentTarget);
    fd.delete("files");
    const supabase = createClient();
    const items: { url: string; width: number | null; height: number | null }[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setBusy(`Subiendo ${i + 1} de ${files.length}…`);
        const { blob, ext, width, height } = await shrinkImage(files[i]);
        const path = `clientas/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("products").upload(path, blob, { contentType: blob.type || undefined, cacheControl: "31536000" });
        if (error) throw error;
        items.push({ url: supabase.storage.from("products").getPublicUrl(path).data.publicUrl, width, height });
      }
      setBusy("Guardando…");
      fd.set("items", JSON.stringify(items));
      const res = await addPhotos(fd);
      if (res && "error" in res) return toast(res.error, "error");
      toast(items.length === 1 ? "Foto agregada" : `${items.length} fotos agregadas`);
      formRef.current?.reset();
      pick([]);
      router.refresh();
    } catch (err) {
      toast(`No se pudo subir: ${(err as Error)?.message ?? "revisa tu conexión"}`, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} aria-busy={!!busy} className={`grid gap-3 md:grid-cols-2 ${busy ? "pointer-events-none opacity-70" : ""}`}>
      <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-fucsia/30 bg-fucsia-50/50 p-4 text-center text-sm text-fucsia md:col-span-2">
        <span className="text-2xl">✿</span>
        <span className="font-medium">{files.length ? `${files.length} ${files.length === 1 ? "foto elegida" : "fotos elegidas"} · cambiar` : "Elegir fotos (puedes elegir varias)"}</span>
        <input name="files" type="file" accept="image/*" multiple className="sr-only" onChange={(e) => pick([...(e.target.files ?? [])])} />
      </label>
      {previews.length > 0 && (
        <div className="flex gap-2 overflow-x-auto md:col-span-2">
          {previews.map((u, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa local antes de subir
            <img key={u} src={u} alt={`Foto ${i + 1}`} className="h-24 w-20 shrink-0 rounded-xl object-cover" />
          ))}
        </div>
      )}
      <input name="customer_name" placeholder="Nombre de la clienta (opcional)" className="input" />
      <input name="instagram" placeholder="@instagram (opcional)" className="input" />
      <select name="product_id" defaultValue="" className="input">
        <option value="">Pieza que lleva (opcional)</option>
        {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <input name="caption" placeholder="Frase corta (opcional)" className="input" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked className="h-4 w-4 accent-fucsia" /> La clienta aprobó publicarla (se ve en la tienda)</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" className="h-4 w-4 accent-fucsia" /> Destacar (sale primero en el inicio)</label>
      <p className="text-xs text-gris md:col-span-2">Los datos de arriba se aplican a todas las fotos de esta tanda. Después puedes editar cada una.</p>
      <button className="btn-primary md:w-fit" disabled={!!busy}>{busy ?? "Subir fotos"}</button>
    </form>
  );
}
