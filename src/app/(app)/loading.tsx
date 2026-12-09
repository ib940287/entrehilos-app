// Se muestra al instante al cambiar de pestaña mientras carga la página
export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Cargando">
      <div className="h-9 w-48 rounded-xl bg-black/[.06]" />
      <div className="h-4 w-64 rounded-lg bg-black/[.04]" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-28 rounded-2xl bg-black/[.05]" />
        <div className="h-28 rounded-2xl bg-black/[.05]" />
        <div className="h-28 rounded-2xl bg-black/[.05]" />
      </div>
      <div className="h-64 rounded-2xl bg-black/[.04]" />
    </div>
  );
}
