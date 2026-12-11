import Image from "next/image";

/** Foto de clienta: si sabemos su tamaño se muestra completa (alto natural); si no, recortada 4:5. */
export function UgcImage({ src, alt, width, height, sizes, className = "", priority }: {
  src: string; alt: string; width?: number | null; height?: number | null; sizes: string; className?: string; priority?: boolean;
}) {
  const optimizable = src.startsWith("/") || /^https:\/\/[^/]+\.supabase\.co\//.test(src);
  if (width && height) {
    return optimizable
      ? <Image src={src} alt={alt} width={width} height={height} sizes={sizes} priority={priority} className={`h-auto w-full ${className}`} />
      : <img src={src} alt={alt} width={width} height={height} loading={priority ? "eager" : "lazy"} className={`h-auto w-full ${className}`} />;
  }
  return (
    <div className="relative aspect-[4/5] w-full">
      {optimizable
        ? <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover ${className}`} />
        : <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} className={`absolute inset-0 h-full w-full object-cover ${className}`} />}
    </div>
  );
}
