"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./Wordmark";
import { PrivacyToggle } from "./PrivacyToggle";

/** 5 secciones; las que agrupan varias páginas muestran pestañas arriba (SectionTabs). */
export const SECTIONS = [
  { href: "/admin", label: "Inicio", icon: "◎", pages: [{ href: "/admin", label: "Resumen" }, { href: "/trafico", label: "Tráfico" }] },
  { href: "/pedidos", label: "Pedidos", icon: "✂︎", pages: [{ href: "/pedidos", label: "Pedidos" }, { href: "/clientes", label: "Clientes" }, { href: "/suscriptores", label: "Correos" }] },
  { href: "/popup", label: "Pop-Up", icon: "✿", pages: [] },
  { href: "/catalogo", label: "Productos", icon: "❀", pages: [{ href: "/catalogo", label: "Inventario" }, { href: "/insumos", label: "Insumos" }, { href: "/resenas", label: "Clientas" }] },
  { href: "/gastos", label: "Finanzas", icon: "$", pages: [{ href: "/gastos", label: "Gastos" }, { href: "/cubo", label: "CuboPago" }, { href: "/drops", label: "Drops" }, { href: "/simulador", label: "Simulador" }] },
];

function sectionOf(path: string) {
  return SECTIONS.find((s) => (s.href === "/admin" ? path === "/admin" || path.startsWith("/trafico") : path.startsWith(s.href) || s.pages.some((p) => path.startsWith(p.href))));
}

export function SectionTabs() {
  const path = usePathname();
  const sec = sectionOf(path);
  if (!sec || sec.pages.length < 2) return null;
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto rounded-full bg-black/5 p-1 md:w-fit">
      {sec.pages.map((p) => {
        const on = path.startsWith(p.href);
        return (
          <Link
            key={p.href}
            href={p.href}
            className={`flex-1 whitespace-nowrap rounded-full px-4 py-2 text-center text-sm font-medium transition md:flex-none ${on ? "bg-white text-fucsia shadow-sm" : "text-gris"}`}
          >
            {p.label}
          </Link>
        );
      })}
    </div>
  );
}

export function Nav({ email }: { email: string }) {
  const path = usePathname();
  const current = sectionOf(path);
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-black/5 bg-white px-4 py-6 md:flex">
        <Link href="/admin" className="mb-8 px-2 text-3xl">
          <Wordmark />
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {SECTIONS.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${
                current === s ? "bg-fucsia-50 font-semibold text-fucsia" : "text-tinta hover:bg-black/5"
              }`}
            >
              <span className="w-4 text-center">{s.icon}</span>
              {s.label}
            </Link>
          ))}
        </nav>
        <PrivacyToggle className="mb-2 w-fit" />
        <Link href="/" target="_blank" className="mb-2 rounded-xl bg-lima px-3 py-2 text-xs text-tinta">
          Ver tienda pública ↗
        </Link>
        <Link href="/ajustes" className={`rounded-xl px-3 py-2 text-xs ${path.startsWith("/ajustes") ? "bg-fucsia-50 text-fucsia" : "text-gris hover:bg-black/5"}`}>
          <div className="truncate">{email}</div>
          <div className="mt-0.5 underline">Equipo y cuenta</div>
        </Link>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-black/5 bg-white/90 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/admin" className="text-2xl">
          <Wordmark />
        </Link>
        <div className="flex items-center gap-1">
          <PrivacyToggle />
          <Link href="/" target="_blank" className="rounded-full bg-lima px-3 py-1.5 text-xs text-tinta">Tienda ↗</Link>
          <Link
            href="/ajustes"
            aria-label="Equipo y cuenta"
            className={`flex h-9 w-9 items-center justify-center rounded-full text-lg ${path.startsWith("/ajustes") ? "bg-fucsia-50 text-fucsia" : "bg-black/5 text-gris"}`}
          >
            ☺
          </Link>
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 rounded-t-3xl bg-white px-4 pt-1.5 pb-[calc(max(0.5rem,calc(env(safe-area-inset-bottom)-0.75rem))+0.375rem)] shadow-[0_-6px_24px_rgba(43,45,66,0.12)] ring-1 ring-black/5 md:hidden">
        {SECTIONS.map((s) => {
          const on = current === s;
          return (
            <Link
              key={s.href}
              href={s.href}
              className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 text-xs font-medium transition ${on ? "bg-fucsia-50 text-fucsia" : "text-gris active:bg-black/5"}`}
            >
              <span className="text-2xl leading-none">{s.icon}</span>
              {s.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
