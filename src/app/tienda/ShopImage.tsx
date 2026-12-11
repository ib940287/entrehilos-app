import Image from "next/image";

/** Foto de producto optimizada (WebP/AVIF al tamaño de la pantalla) cuando viene de /public o de Supabase. */
export function ShopImage({ src, alt, sizes, priority, className }: { src: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  const optimizable = src.startsWith("/") || /^https:\/\/[^/]+\.supabase\.co\//.test(src);
  if (!optimizable) return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} className={`absolute inset-0 h-full w-full object-cover ${className ?? ""}`} />;
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover ${className ?? ""}`} />;
}
