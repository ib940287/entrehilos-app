"use client";
import { useState } from "react";
import { shrinkImage } from "@/lib/image-resize";
import { toast } from "./toast";

/**
 * Campo de archivo para fotos que se suben con un formulario normal: al elegir la foto,
 * la achica en el navegador (las del celular pesan 3–10 MB) y la cambia en el mismo campo.
 * Así el guardado sube ~300 KB en vez de varios MB. Los PDF se dejan tal cual.
 */
// Vercel corta cualquier envío de más de 4.5 MB antes de que llegue al app (sale "No se pudo guardar").
const MAX_BYTES = 4 * 1024 * 1024;

function tooBig(input: HTMLInputElement, size: number) {
  toast(`La foto pesa ${(size / 1024 / 1024).toFixed(1)} MB y no se puede subir (máximo 4 MB). Expórtala más liviana o como JPG.`, "error");
  input.value = "";
}

export function PhotoInput({ name, accept = "image/*", capture, className = "input" }: {
  name: string; accept?: string; capture?: "environment" | "user"; className?: string;
}) {
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) {
      if (file.size > MAX_BYTES) tooBig(input, file.size);
      return;
    }
    setBusy(true);
    try {
      const { blob, ext, width } = await shrinkImage(file);
      if (width === null) {
        // El navegador no pudo leerla (ej. HEIC del iPhone en Chrome): se sube igual, pero avisamos
        if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)) {
          toast("Esa foto es HEIC (iPhone) y Chrome no la muestra. Mejor expórtala como JPG antes de subirla.", "error");
        }
        if (file.size > MAX_BYTES) tooBig(input, file.size);
        return;
      }
      if (blob.size >= file.size) return;
      const base = file.name.replace(/\.[^.]+$/, "") || "foto";
      const dt = new DataTransfer();
      dt.items.add(new File([blob], `${base}.${ext}`, { type: blob.type }));
      input.files = dt.files;
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input type="file" name={name} accept={accept} capture={capture} className={className} onChange={onChange} />
      {busy && <p className="mt-1 text-xs text-gris">Preparando la foto…</p>}
    </>
  );
}
