/** Estrellas de una reseña (1 a 5), en fucsia. */
export function Stars({ rating, className = "" }: { rating: number; className?: string }) {
  const r = Math.max(0, Math.min(5, rating));
  return (
    <span className={`inline-flex gap-0.5 text-fucsia ${className}`} role="img" aria-label={`${r} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className="h-[1em] w-[1em]" aria-hidden>
          <path
            d="M10 1.8l2.47 5.2 5.7.68-4.2 3.92 1.1 5.64L10 14.46l-5.07 2.78 1.1-5.64L1.83 7.68l5.7-.68z"
            fill={i <= Math.round(r) ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      ))}
    </span>
  );
}
