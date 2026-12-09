"use client";
import { useState, useTransition } from "react";
import { searchCustomers, type FoundCustomer } from "@/app/(app)/clientes/actions";

/**
 * Buscador de clientas: escribes, tocas 🔍 y eliges una existente (se jalan sus datos)
 * o "Nueva clienta" si no está.
 */
export function CustomerPicker({ onPick, autoFocus, required }: { onPick: (c: FoundCustomer | null, name: string) => void; autoFocus?: boolean; required?: boolean }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<FoundCustomer[] | null>(null);
  const [pending, start] = useTransition();

  function search() {
    if (!q.trim()) return;
    start(async () => setResults(await searchCustomers(q)));
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setResults(null);
            // Mientras no se elija, el formulario no se puede guardar
            e.target.setCustomValidity(e.target.value.trim() ? "Toca 🔍 y elige la clienta o “Nueva clienta”." : "");
          }}
          onInvalid={(e) => {
            if (!q.trim()) e.currentTarget.setCustomValidity("Busca la clienta o créala como nueva.");
          }}
          required={required}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          placeholder="Buscar clienta (nombre, celular, email)"
          className="input flex-1"
          autoFocus={autoFocus}
          enterKeyHint="search"
        />
        <button type="button" onClick={search} disabled={!q.trim() || pending} className="btn-primary shrink-0 px-4" aria-label="Buscar">
          {pending ? "…" : "🔍"}
        </button>
      </div>
      {results && (
        <div className="overflow-hidden rounded-2xl ring-1 ring-black/10">
          {results.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => onPick(c, c.name)}
              className="block w-full border-b border-black/5 px-4 py-2.5 text-left hover:bg-fucsia-50"
            >
              <div className="font-medium">{c.name}</div>
              <div className="truncate text-xs text-gris">
                {[c.phone, c.email, c.instagram && `@${c.instagram}`].filter(Boolean).join(" · ") || "sin contacto"}
              </div>
            </button>
          ))}
          {!results.length && <div className="px-4 py-2 text-sm text-gris">No hay ninguna clienta con “{q.trim()}”.</div>}
          <button type="button" onClick={() => onPick(null, q.trim())} className="block w-full px-4 py-2.5 text-left font-medium text-fucsia hover:bg-fucsia-50">
            ＋ Nueva clienta: {q.trim()}
          </button>
        </div>
      )}
    </div>
  );
}

/** Tarjeta de la clienta elegida, con botón para cambiarla. */
export function PickedCustomer({ name, isNew, onChange }: { name: string; isNew: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-fucsia-50 px-4 py-2.5">
      <div>
        <div className="font-medium">{name}</div>
        <div className="text-xs text-gris">{isNew ? "Clienta nueva: se crea al guardar" : "Clienta registrada: datos cargados"}</div>
      </div>
      <button type="button" onClick={onChange} className="text-sm text-fucsia underline">Cambiar</button>
    </div>
  );
}
