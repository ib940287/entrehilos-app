"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/components/toast";
import { clearHeroVideo, saveHeroVideo } from "./actions";

const MAX_MB = 45;
const TYPES: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };

/** Saca una foto del video (a los 0.5 s) para mostrarla mientras carga. */
async function posterFrom(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await new Promise<void>((ok, bad) => { v.onloadeddata = () => ok(); v.onerror = () => bad(); });
    v.currentTime = Math.min(0.5, (v.duration || 1) / 2);
    await new Promise<void>((ok) => { v.onseeked = () => ok(); });
    const scale = Math.min(1, 1080 / Math.max(v.videoWidth, 1));
    const c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((b) => ok(b), "image/jpeg", 0.82));
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Video vertical de la portada de la tienda (el reel del teléfono). */
export function HeroVideoUploader({ current }: { current: string | null }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const prev = useRef<string | null>(null);
  useEffect(() => () => { if (prev.current) URL.revokeObjectURL(prev.current); }, []);

  function pick(f: File | null) {
    if (prev.current) URL.revokeObjectURL(prev.current);
    prev.current = f ? URL.createObjectURL(f) : null;
    setFile(f);
    setPreview(prev.current);
  }

  async function upload() {
    if (!file) return toast("Elige un video.", "error");
    const ext = TYPES[file.type];
    if (!ext) return toast("El video tiene que ser MP4, MOV o WEBM.", "error");
    if (file.size > MAX_MB * 1024 * 1024) return toast(`El video pesa mucho (máximo ${MAX_MB} MB). Recórtalo o expórtalo más liviano.`, "error");
    const supabase = createClient();
    const id = crypto.randomUUID();
    try {
      setBusy("Preparando…");
      const poster = await posterFrom(file);
      setBusy("Subiendo video…");
      const vPath = `portada/${id}.${ext}`;
      const { error } = await supabase.storage.from("products").upload(vPath, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) throw error;
      let posterUrl: string | null = null;
      if (poster) {
        const pPath = `portada/${id}.jpg`;
        const r = await supabase.storage.from("products").upload(pPath, poster, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (!r.error) posterUrl = supabase.storage.from("products").getPublicUrl(pPath).data.publicUrl;
      }
      setBusy("Guardando…");
      const res = await saveHeroVideo(supabase.storage.from("products").getPublicUrl(vPath).data.publicUrl, posterUrl);
      if (res && "error" in res) return toast(res.error, "error");
      toast("Video de portada publicado");
      pick(null);
      router.refresh();
    } catch (err) {
      toast(`No se pudo subir: ${(err as Error)?.message ?? "revisa tu conexión"}`, "error");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!confirm("¿Quitar el video? La portada vuelve a pasar las fotos de la marca.")) return;
    setBusy("Quitando…");
    const res = await clearHeroVideo();
    setBusy(null);
    if (res && "error" in res) return toast(res.error, "error");
    toast("Video quitado");
    router.refresh();
  }

  return (
    <div className="grid gap-5 md:grid-cols-[220px_1fr]">
      <div className="relative mx-auto aspect-[9/16] w-48 overflow-hidden rounded-[1.6rem] bg-tinta ring-4 ring-white shadow-lg md:w-full">
        {preview || current ? (
          <video src={preview ?? current!} muted loop autoPlay playsInline className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center p-4 text-center text-xs text-white/70">Sin video: la portada pasa las fotos de la marca como historias</div>
        )}
      </div>
      <div className={`space-y-3 ${busy ? "pointer-events-none opacity-70" : ""}`}>
        <p className="text-sm text-gris">
          Es el video que se ve dentro del teléfono en la portada de la tienda (y a pantalla completa en celular). Usa un video <b>vertical</b> (9:16), de 10 a 30 segundos, sin sonido importante (se reproduce en silencio).
        </p>
        <p className="text-xs text-gris">Máximo {MAX_MB} MB. Si es de iPhone y no se ve en Chrome, expórtalo como MP4 (en Ajustes → Cámara → Formatos → &quot;Más compatible&quot;) o pásalo por CapCut.</p>
        <label className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-fucsia/30 bg-fucsia-50/50 p-4 text-center text-sm text-fucsia">
          <span className="font-medium">{file ? `${file.name} · cambiar` : current ? "Cambiar el video" : "Elegir video"}</span>
          <input type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={upload} disabled={!file || !!busy} className="btn-primary">{busy ?? "Publicar en la portada"}</button>
          {current && !file && <button type="button" onClick={remove} disabled={!!busy} className="btn-ghost text-red-600">Quitar video</button>}
          <a href="/" target="_blank" className="btn-secondary">Ver la tienda ↗</a>
        </div>
      </div>
    </div>
  );
}
