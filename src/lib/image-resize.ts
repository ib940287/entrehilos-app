/**
 * Achica una foto en el navegador antes de subirla (las del celular pesan 3–10 MB).
 * Devuelve la imagen en WebP (o JPEG si el navegador no sabe hacer WebP) con su ancho y alto.
 * Si el navegador no puede leer el formato (ej. HEIC en Chrome), devuelve el archivo original.
 */
export async function shrinkImage(file: File, maxSide = 1800): Promise<{ blob: Blob; ext: string; width: number | null; height: number | null }> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const width = Math.round(bmp.width * scale);
    const height = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, width, height);
    bmp.close();
    const toBlob = (type: string) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.85));
    let blob = await toBlob("image/webp");
    if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
    if (!blob) throw new Error("no blob");
    return { blob, ext: blob.type === "image/webp" ? "webp" : "jpg", width, height };
  } catch {
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    return { blob: file, ext, width: null, height: null };
  }
}
