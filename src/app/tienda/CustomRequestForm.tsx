"use client";
import { useState } from "react";
import { shrinkImage } from "@/lib/image-resize";
import { sendCustomRequest, uploadReferencePhoto } from "./actions";

const GARMENTS = ["T-shirt", "Tank top", "Tote bag", "Camisa", "Cartera", "Mi propia prenda", "Otra cosa"];
const MAX_PHOTOS = 5;

/**
 * Solicitud de bordado custom: datos, idea y fotos de referencia. Sin precios: les escribimos para cotizar.
 * Dos salidas: "Enviar solicitud" (llega al correo de la tienda) o "escríbenos directo a WhatsApp" con la idea ya escrita.
 */
export function CustomRequestForm({ whatsapp, instagram, product, garment: initialGarment }: { whatsapp: string | null; instagram: string; product?: string; garment?: string }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [garment, setGarment] = useState(initialGarment ?? "");
  const [idea, setIdea] = useState("");
  const [website, setWebsite] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])].slice(0, MAX_PHOTOS - photos.length);
    e.target.value = "";
    if (!files.length) return;
    setError(null);
    setUploading((n) => n + files.length);
    await Promise.all(files.map(async (f) => {
      try {
        const { blob, ext } = await shrinkImage(f, 1600);
        const fd = new FormData();
        fd.set("photo", new File([blob], `ref.${ext}`, { type: blob.type || f.type }));
        const r = await uploadReferencePhoto(fd);
        if ("error" in r) setError(r.error); else setPhotos((p) => [...p, r.url].slice(0, MAX_PHOTOS));
      } catch { setError("No pudimos subir una foto. Intenta de nuevo."); }
      setUploading((n) => n - 1);
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true); setError(null);
    try {
      const r = await sendCustomRequest({ name, phone, email, garment, idea, photos, product, website });
      if ("error" in r) setError(r.error); else setSent(true);
    } catch { setError("No pudimos enviar tu solicitud. Intenta de nuevo o escríbenos por WhatsApp."); }
    setSending(false);
  }

  const waText = ["Hola entrehilos! Quiero un bordado custom.", garment && `Prenda: ${garment}`, product && `Vi: ${product}`, idea && `Mi idea: ${idea}`].filter(Boolean).join("\n");
  const waHref = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(waText)}` : `https://ig.me/m/${instagram}`;

  if (sent) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="font-serif text-3xl italic lowercase">¡recibido! <span className="text-fucsia">✿</span></p>
        <p className="mx-auto mt-3 max-w-sm text-sm text-gris">Te escribimos al {phone} para afinar el diseño y darte el precio. Si no puedes esperar, escríbenos directo.</p>
        <a href={waHref} target="_blank" rel="noreferrer" className="mx-auto mt-6 block max-w-xs rounded-full border border-tinta px-6 py-3 text-sm transition hover:bg-tinta hover:text-white">
          {whatsapp ? "Escribir por WhatsApp" : "Escribir por Instagram"}
        </a>
      </div>
    );
  }

  const label = "mb-1.5 block text-sm";
  return (
    <form onSubmit={submit} className="space-y-5 rounded-3xl bg-white p-5 shadow-sm md:p-8">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="cr-name" className={label}>Nombre *</label>
          <input id="cr-name" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="shop-field" />
        </div>
        <div>
          <label htmlFor="cr-phone" className={label}>Celular / WhatsApp *</label>
          <input id="cr-phone" required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="6000-0000" className="shop-field" />
        </div>
        <div>
          <label htmlFor="cr-email" className={label}>Correo (opcional)</label>
          <input id="cr-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="shop-field" />
        </div>
        <div>
          <label htmlFor="cr-garment" className={label}>¿En qué lo bordamos?</label>
          <select id="cr-garment" value={garment} onChange={(e) => setGarment(e.target.value)} className="shop-field">
            <option value="">Elige una opción</option>
            {[...new Set([...(initialGarment ? [initialGarment] : []), ...GARMENTS])].map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="cr-idea" className={label}>Describe tu idea</label>
        <textarea id="cr-idea" rows={4} value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={2000}
          placeholder="Qué quieres bordar (nombre, frase, logo, dibujo…), colores, dónde va (pecho, espalda, manga) y para cuándo lo necesitas."
          className="shop-field" />
      </div>

      <div>
        <div className={label}>Fotos de referencia (hasta {MAX_PHOTOS})</div>
        <div className="flex flex-wrap gap-2">
          {photos.map((u) => (
            <div key={u} className="relative h-20 w-20 overflow-hidden rounded-xl bg-crema">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="Foto de referencia" className="h-full w-full object-cover" />
              <button type="button" aria-label="Quitar foto" onClick={() => setPhotos((p) => p.filter((x) => x !== u))}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-sm">×</button>
            </div>
          ))}
          {Array.from({ length: uploading }).map((_, i) => <div key={`u${i}`} className="h-20 w-20 animate-pulse rounded-xl bg-crema" />)}
          {photos.length + uploading < MAX_PHOTOS && (
            <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-tinta/25 text-xs text-gris transition hover:border-fucsia hover:text-fucsia">
              <span className="text-2xl leading-none">＋</span>subir
              <input type="file" accept="image/*" multiple className="sr-only" onChange={onPhotos} />
            </label>
          )}
        </div>
      </div>

      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="grid gap-3 md:grid-cols-2">
        <button type="submit" disabled={sending || uploading > 0} className="rounded-full bg-fucsia px-6 py-3.5 text-sm font-medium text-white transition hover:bg-fucsia-700 disabled:opacity-60">
          {sending ? "Enviando…" : uploading > 0 ? "Subiendo fotos…" : "Enviar solicitud"}
        </button>
        <a href={waHref} target="_blank" rel="noreferrer" className="rounded-full border border-tinta px-6 py-3.5 text-center text-sm transition hover:bg-tinta hover:text-white">
          {whatsapp ? "o mejor escríbenos directo a WhatsApp" : "o mejor escríbenos directo por Instagram"}
        </a>
      </div>
      <p className="text-center text-xs text-gris">Cada custom es único: te escribimos para afinar el diseño y darte el precio antes de bordar.</p>
    </form>
  );
}
