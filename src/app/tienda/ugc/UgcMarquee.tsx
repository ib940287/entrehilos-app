import Link from "next/link";
import { UgcImage } from "./UgcImage";
import type { GalleryPhoto } from "./UgcGallery";
import { photoAlt } from "./alt";

/**
 * Cinta de fotos de clientas que se desliza sola (se pausa al pasar el dedo o el mouse).
 * Con "reducir movimiento" activado queda como fila que se desliza a mano.
 */
export function UgcMarquee({ photos, title = "así lo llevan ellas", subtitle = "fotos reales de nuestras clientas" }: { photos: GalleryPhoto[]; title?: string; subtitle?: string }) {
  if (photos.length === 0) return null;
  // Repetimos la lista hasta tener suficientes fotos para que la cinta no quede corta en pantallas anchas.
  const base = photos.slice(0, 16);
  const reps = Math.max(1, Math.ceil(8 / base.length));
  const loop = Array.from({ length: reps }, () => base).flat();
  const secs = Math.max(25, loop.length * 5);

  return (
    <section className="py-10" aria-labelledby="ugc-cinta">
      <div className="mx-auto flex max-w-6xl items-end justify-between gap-4 px-4">
        <div>
          <h2 id="ugc-cinta" className="font-serif text-3xl font-bold italic lowercase"><Link href="/clientas">{title}</Link></h2>
          <p className="font-hand text-lg text-lavanda">{subtitle}</p>
        </div>
        <Link href="/clientas" className="shrink-0 text-sm underline underline-offset-4">Ver todas</Link>
      </div>
      <div className="ugc-marquee group mt-5 overflow-hidden">
        <div className="ugc-track flex w-max group-hover:[animation-play-state:paused] group-active:[animation-play-state:paused]" style={{ animationDuration: `${secs}s` }}>
          {[0, 1].map((copy) =>
            loop.map((p, i) => (
              <Link
                key={`${copy}-${i}-${p.id}`}
                href="/clientas"
                aria-hidden={copy === 1 || undefined}
                tabIndex={copy === 1 ? -1 : undefined}
                className="relative mr-3 block w-44 shrink-0 overflow-hidden bg-fucsia-50 sm:w-56 md:w-64"
              >
                <UgcImage src={p.image_url} alt={copy === 1 ? "" : photoAlt(p)} sizes="(min-width: 768px) 256px, 176px" />
                {p.customer_name && (
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent px-3 pb-2 pt-6 font-hand text-base text-white">{p.customer_name}</span>
                )}
              </Link>
            )),
          )}
        </div>
      </div>
    </section>
  );
}
