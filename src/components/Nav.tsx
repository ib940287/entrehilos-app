"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./Wordmark";

const LINKS = [
  { href: "/", label: "Resumen", icon: "◎" },
  { href: "/pedidos", label: "Pedidos", icon: "✂︎" },
  { href: "/popup", label: "Pop-Up", icon: "✿" },
  { href: "/clientes", label: "Clientes", icon: "♡" },
  { href: "/catalogo", label: "Catálogo", icon: "❀" },
  { href: "/insumos", label: "Insumos", icon: "⌘" },
  { href: "/drops", label: "Drops", icon: "✦" },
  { href: "/gastos", label: "Gastos", icon: "$" },
  { href: "/simulador", label: "Simulador", icon: "≈" },
  { href: "/ajustes", label: "Equipo", icon: "☺" },
];
const MOBILE = ["/", "/pedidos", "/popup", "/gastos", "/catalogo"];

function active(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function Nav({ email }: { email: string }) {
  const path = usePathname();
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-black/5 bg-white px-4 py-6 md:flex">
        <Link href="/" className="mb-8 px-2 text-3xl">
          <Wordmark />
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${
                active(path, l.href) ? "bg-fucsia-50 font-semibold text-fucsia" : "text-tinta hover:bg-black/5"
              }`}
            >
              <span className="w-4 text-center">{l.icon}</span>
              {l.label}
            </Link>
          ))}
        </nav>
        <Link href="/tienda" target="_blank" className="mb-3 rounded-xl bg-lima-50 px-3 py-2 text-xs text-lima-700">
          Ver tienda pública ↗
        </Link>
        <form action="/logout" method="post" className="px-2 text-xs text-gris">
          <div className="truncate">{email}</div>
          <button className="mt-1 underline">Cerrar sesión</button>
        </form>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-black/5 bg-white/90 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/" className="text-2xl">
          <Wordmark />
        </Link>
        <details className="relative">
          <summary className="btn-ghost btn-sm list-none">Menú ☰</summary>
          <div className="card absolute right-0 mt-2 flex w-48 flex-col p-2">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm hover:bg-black/5">
                {l.label}
              </Link>
            ))}
            <Link href="/tienda" target="_blank" className="rounded-lg px-3 py-2 text-sm text-lima-700">
              Tienda pública ↗
            </Link>
            <form action="/logout" method="post">
              <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-gris">Cerrar sesión</button>
            </form>
          </div>
        </details>
      </header>

      <nav className="fixed inset-x-3 bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-0.75rem))] z-20 grid grid-cols-5 rounded-3xl bg-white/95 p-1.5 shadow-[0_8px_30px_rgba(43,45,66,0.18)] ring-1 ring-black/5 backdrop-blur md:hidden">
        {LINKS.filter((l) => MOBILE.includes(l.href)).map((l) => {
          const on = active(path, l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 text-xs font-medium transition ${on ? "bg-fucsia-50 text-fucsia" : "text-gris active:bg-black/5"}`}
            >
              <span className="text-2xl leading-none">{l.icon}</span>
              {l.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
