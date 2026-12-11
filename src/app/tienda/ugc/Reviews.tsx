import Link from "next/link";
import { Stars } from "./Stars";
import { UgcImage } from "./UgcImage";

export type ReviewView = {
  id: string;
  author_name: string;
  location: string | null;
  rating: number;
  body: string;
  product_name: string | null;
  product_href: string | null;
  photo_url: string | null;
  review_date: string;
};

const TONES = ["bg-fucsia-50", "bg-lima-50", "bg-lavanda-50", "bg-white ring-1 ring-black/5"];

export function fmtReviewDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("es-PA", { month: "long", year: "numeric" });
}

/** Tarjeta de reseña: comillas grandes, texto, estrellas y firma manuscrita. */
export function ReviewCard({ r, tone = 0, compact = false }: { r: ReviewView; tone?: number; compact?: boolean }) {
  return (
    <figure className={`relative flex h-full flex-col overflow-hidden p-6 ${TONES[tone % TONES.length]}`}>
      <span aria-hidden className="pointer-events-none absolute -top-3 right-4 select-none font-serif text-[7rem] italic leading-none text-fucsia/15">”</span>
      {r.photo_url && !compact && (
        <div className="-mx-6 -mt-6 mb-5 overflow-hidden">
          <UgcImage src={r.photo_url} alt={`${r.author_name} con su pieza EntreHilos`} sizes="(min-width: 768px) 33vw, 100vw" />
        </div>
      )}
      <Stars rating={r.rating} className="text-sm" />
      <blockquote className={`relative mt-3 flex-1 font-serif italic leading-relaxed text-tinta ${r.body.length < 120 ? "text-xl" : "text-base"}`}>
        “{r.body}”
      </blockquote>
      <figcaption className="mt-5 flex items-center gap-3">
        {r.photo_url && compact && (
          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-white">
            <UgcImage src={r.photo_url} alt="" sizes="40px" />
          </span>
        )}
        <span className="min-w-0">
          <span className="block font-hand text-xl leading-tight text-lavanda">{r.author_name}</span>
          <span className="block text-[11px] uppercase tracking-[0.15em] text-gris">
            {[r.location, r.product_href ? null : r.product_name].filter(Boolean).join(" · ")}
            {r.product_href && (
              <>
                {r.location ? " · " : ""}
                <Link href={r.product_href} className="underline-offset-4 hover:text-fucsia hover:underline">{r.product_name}</Link>
              </>
            )}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

/** Resumen: promedio grande + estrellas + cantidad. */
export function RatingSummary({ avg, count }: { avg: number; count: number }) {
  return (
    <div className="flex items-center justify-center gap-4">
      <span className="font-serif text-6xl font-bold italic text-fucsia">{avg.toFixed(1)}</span>
      <span className="text-left">
        <Stars rating={avg} className="text-lg" />
        <span className="mt-1 block text-xs uppercase tracking-[0.2em] text-gris">{count} {count === 1 ? "reseña" : "reseñas"}</span>
      </span>
    </div>
  );
}

/** Muro de reseñas en mosaico. */
export function ReviewsWall({ reviews }: { reviews: ReviewView[] }) {
  return (
    <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
      {reviews.map((r, i) => (
        <div key={r.id} className="ugc-in mb-4 break-inside-avoid" style={{ animationDelay: `${Math.min(i, 9) * 70}ms` }}>
          <ReviewCard r={r} tone={i} />
        </div>
      ))}
    </div>
  );
}
