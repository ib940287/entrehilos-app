export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-serif font-bold tracking-tight ${className}`}>
      <span className="text-fucsia">entre</span>
      <span className="italic text-lima">hilos</span>
    </span>
  );
}
