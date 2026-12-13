"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { recordSale, quickExpense, type SaleLine } from "@/app/popup/actions";
import { CARD_METHOD, CUBO_POS, EXPENSE_CATEGORIES } from "@/lib/constants";
import { money, shortDate, todayISO } from "@/lib/format";
import { ActionForm } from "./ActionForm";
import { toast } from "./toast";
import { CustomerPicker, PickedCustomer } from "./CustomerPicker";

export type PosProduct = {
  id: string; name: string; price: number; sizes: string[]; stock: number | null;
  image_url: string | null; kind: string; featured: boolean;
  /** Piezas por talla (solo Colección). */
  bySize?: Record<string, number> | null;
};
type Popup = { id: string; name: string; location: string | null };

const METHODS = [
  { key: "Yappy", label: "Yappy" },
  { key: "Efectivo", label: "Efectivo" },
  { key: CUBO_POS, label: "Tarjeta (POS)" },
  { key: CARD_METHOD, label: "Tarjeta (Link)" },
  { key: "Transferencia", label: "Transf." },
];

type Line = SaleLine & { key: string };

export function PopupPOS({
  popup, products, payers, instagram, qrSvg,
}: {
  popup: Popup; products: PosProduct[]; payers: string[]; instagram: string; qrSvg: string | null;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [picking, setPicking] = useState<string | null>(null);
  const [method, setMethod] = useState("Yappy");
  const [client, setClient] = useState<{ id: string | null; name: string } | null>(null);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const clientOk = !!client && !!phone.trim() && /\S+@\S+\.\S+/.test(email);
  const [cartOpen, setCartOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [custom, setCustom] = useState<{ name: string; price: string; future: boolean } | null>(null);
  const [dueDate, setDueDate] = useState("");
  const [pending, start] = useTransition();

  const total = useMemo(() => lines.reduce((s, l) => s + l.price * l.qty, 0), [lines]);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const hasFuture = lines.some((l) => l.future);
  /** Piezas que se llevan hoy (las de entrega futura no salen del stock). */
  const inCart = (id: string) => lines.filter((l) => l.product_id === id && !l.future).reduce((s, l) => s + l.qty, 0);
  const inCartSize = (id: string, size: string) => lines.filter((l) => l.product_id === id && l.size === size && !l.future).reduce((s, l) => s + l.qty, 0);
  const inBag = (id: string) => lines.filter((l) => l.product_id === id).reduce((s, l) => s + l.qty, 0);
  /** Cuántas quedan de una talla (null = sin control de stock). */
  const leftOf = (p: PosProduct, size: string) => (p.bySize && size in p.bySize ? p.bySize[size] - inCartSize(p.id, size) : null);

  const lineKey = (id: string, size: string | null, future: boolean) => `${id}|${size ?? ""}${future ? "|futura" : ""}`;

  /** Suma una línea; si ya existe una igual (misma pieza, talla y forma de entrega) le sube la cantidad. */
  function push(line: Omit<Line, "key" | "qty"> & { qty?: number }) {
    const key = lineKey(line.product_id!, line.size, !!line.future);
    const qty = line.qty ?? 1;
    setLines((ls) =>
      ls.some((l) => l.key === key)
        ? ls.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
        : [...ls, { ...line, key, qty }],
    );
  }

  function add(p: PosProduct, size: string | null) {
    const left = size ? leftOf(p, size) : null;
    const noStock = (left !== null && left <= 0) || (p.stock !== null && inCart(p.id) >= p.stock);
    // Sin stock: se puede pedir igual, como entrega futura.
    if (noStock) toast(`No queda ${p.name}${size ? ` en ${size}` : ""}: va como entrega futura 📅`);
    push({ product_id: p.id, name: p.name, size, price: Number(p.price), future: noStock });
    setPicking(null);
  }

  function tap(p: PosProduct) {
    if (p.sizes.length > 1) setPicking(picking === p.id ? null : p.id);
    else add(p, p.sizes[0] ?? null);
  }

  function addCustom() {
    const price = Number(custom?.price);
    if (!custom?.name || !(price >= 0)) return;
    setLines((ls) => [...ls, { key: `custom-${Date.now()}`, product_id: null, name: custom.name, size: null, qty: 1, price, future: custom.future }]);
    setCustom(null);
  }

  /** Cambia una línea entre "se lleva hoy" y "entrega futura". */
  function toggleFuture(l: Line) {
    if (!l.product_id) return setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, future: !x.future } : x)));
    const future = !l.future;
    if (!future) {
      const p = products.find((x) => x.id === l.product_id);
      const left = p ? (l.size ? leftOf(p, l.size) : p.stock === null ? null : p.stock - inCart(p.id)) : null;
      if (left !== null && left < l.qty) return toast(`No hay stock para llevarse ${l.qty} hoy`, "error");
    }
    setLines((ls) => ls.filter((x) => x.key !== l.key));
    push({ ...l, future });
  }

  function changeQty(key: string, d: number) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, qty: l.qty + d } : l)).filter((l) => l.qty > 0));
  }

  function charge() {
    if (!client) return toast("Busca la clienta o créala como nueva.", "error");
    if (!clientOk) return toast("Falta el celular o un email válido de la clienta.", "error");
    if (hasFuture && !dueDate) return toast("Pon la fecha de entrega de las piezas a futuro.", "error");
    start(async () => {
      const r = await recordSale(popup.id, {
        lines: lines.map(({ product_id, name, size, qty, price, future }) => ({ product_id, name, size, qty, price, future: !!future })),
        due_date: hasFuture ? dueDate : null,
        payment_method: method,
        customer_id: client.id,
        customer_name: client.name,
        customer_phone: phone,
        customer_email: email,
      });
      if (r && "error" in r) return toast(r.error, "error");
      toast(`¡Venta registrada! ${money(total)} ✿`);
      if (r?.notice) toast(r.notice);
      if (r?.warn) toast(r.warn, "error");
      setLines([]);
      setDueDate("");
      setClient(null);
      setPhone("");
      setEmail("");
      setCartOpen(false);
    });
  }

  const cart = (
    <div className="flex h-full flex-col">
      <div className="flex items-baseline justify-between">
        <h2 className="font-serif text-2xl font-bold">Tu bolsita</h2>
        {lines.length > 0 && (
          <button onClick={() => setLines([])} className="text-xs text-gris hover:text-red-600">vaciar</button>
        )}
      </div>
      {lines.length === 0 ? (
        <p className="py-8 text-center font-hand text-lg text-lavanda">toca una pieza para agregarla ✿</p>
      ) : (
        <ul className="mt-3 flex-1 divide-y divide-black/5 overflow-y-auto">
          {lines.map((l) => (
            <li key={l.key} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{l.name}</div>
                <div className="text-xs text-gris">{[l.size, money(l.price)].filter(Boolean).join(" · ")}</div>
                <button
                  onClick={() => toggleFuture(l)}
                  className={`mt-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${
                    l.future ? "bg-lavanda-50 text-lavanda ring-lavanda/40" : "bg-white text-gris ring-black/10"
                  }`}
                >
                  {l.future ? `📅 entrega futura${dueDate ? ` · ${shortDate(dueDate)}` : ""}` : "se lleva hoy ✓"}
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => changeQty(l.key, -1)} className="h-8 w-8 rounded-full bg-black/5 text-lg leading-none">−</button>
                <span className="w-6 text-center tabular-nums">{l.qty}</span>
                <button onClick={() => changeQty(l.key, +1)} className="h-8 w-8 rounded-full bg-black/5 text-lg leading-none">+</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {hasFuture && (
        <div className="mt-3 rounded-2xl bg-lavanda-50 p-3">
          <label className="label">📅 Fecha de entrega de lo que va a futuro *</label>
          <input type="date" value={dueDate} min={todayISO()} onChange={(e) => setDueDate(e.target.value)} className="input mt-1" />
          <p className="mt-1 text-xs text-gris">Esas piezas entran al tablero de pedidos como Nuevo. Lo demás queda entregado hoy.</p>
        </div>
      )}

      <div className="mt-4 border-t border-dashed border-black/10 pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-gris">Total</span>
          <span className="font-serif text-4xl font-bold text-fucsia tabular-nums">{money(total)}</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {METHODS.map((m) => (
            <button
              key={m.key}
              onClick={() => setMethod(m.key)}
              className={`rounded-xl px-1 py-2 text-xs font-medium ring-1 transition ${
                method === m.key ? "bg-tinta text-white ring-tinta" : "bg-white ring-black/10"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="mt-3 space-y-2">
          {client ? (
            <>
              <PickedCustomer name={client.name} isNew={!client.id} onChange={() => setClient(null)} />
              <div className="grid grid-cols-2 gap-2">
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Celular *" inputMode="tel" className="input" />
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" type="email" inputMode="email" className="input" />
              </div>
            </>
          ) : (
            <CustomerPicker
              onPick={(c, name) => {
                setClient({ id: c?.id ?? null, name });
                setPhone(c?.phone ?? "");
                setEmail(c?.email ?? "");
              }}
            />
          )}
        </div>
        <button onClick={charge} disabled={!lines.length || !clientOk || pending} className="btn-primary mt-3 w-full py-3 text-base">
          {pending ? "Guardando…" : `Registrar venta${count ? ` · ${count} ${count === 1 ? "pieza" : "piezas"}` : ""}`}
        </button>
      </div>
    </div>
  );

  return (
    <div className="pb-28 lg:pb-0">
      {/* Portada */}
      <header className="relative overflow-hidden bg-fucsia px-4 pb-10 pt-6 text-center text-white">
        <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-lima/30 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 -right-10 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex justify-end gap-2 text-xs">
          <button onClick={() => setExpenseOpen(true)} className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur hover:bg-white/25">＋ Gasto</button>
          <Link href={`/popup/${popup.id}#productos`} className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur hover:bg-white/25">Productos</Link>
          <Link href={`/popup/${popup.id}`} className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur hover:bg-white/25">Resumen</Link>
          <Link href="/admin" className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur hover:bg-white/25">Salir</Link>
        </div>
        <div className="relative mt-4 text-6xl md:text-8xl">
          <span className="font-serif font-bold">entre</span>
          <span className="font-serif font-bold italic text-lima">hilos</span>
        </div>
        <p className="relative mt-3 font-hand text-xl">bordado a mano en Panamá · cada pieza es única, como tú</p>
        <div className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-medium text-fucsia">
          ✿ {popup.name}{popup.location ? ` · ${popup.location}` : ""}
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_380px]">
        {/* Piezas */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {products.length === 0 && (
            <Link href={`/popup/${popup.id}#productos`} className="col-span-full rounded-3xl bg-white p-6 text-center ring-1 ring-black/5">
              <span className="font-hand text-lg text-lavanda">Este pop-up no tiene productos todavía.</span>
              <span className="mt-1 block text-sm text-fucsia">Agregar productos →</span>
            </Link>
          )}
          {products.map((p) => {
            const left = p.stock === null ? null : p.stock - inCart(p.id);
            const soldOut = left !== null && left <= 0;
            const qty = inBag(p.id);
            return (
              <div key={p.id} className="relative">
                <button
                  onClick={() => tap(p)}
                  className={`group block w-full overflow-hidden rounded-3xl bg-white text-left ring-1 transition active:scale-[.98] ${
                    qty ? "ring-2 ring-fucsia" : "ring-black/5 hover:shadow-md"
                  }`}
                >
                  <div className="relative aspect-square bg-fucsia-50">
                    {p.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image_url} alt={p.name} className={`h-full w-full object-cover ${soldOut ? "opacity-50 grayscale" : ""}`} />
                    ) : (
                      <div className="flex h-full items-center justify-center font-serif text-4xl font-bold">
                        <span className="text-fucsia">e</span><span className="italic text-lima">h</span>
                      </div>
                    )}
                    {soldOut && <span className="absolute left-2 top-2 rounded-full bg-tinta px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">Sold out · se puede pedir</span>}
                    {!soldOut && left !== null && left <= 3 && (
                      <span className="absolute left-2 top-2 rounded-full bg-lima px-2.5 py-1 text-[11px] text-tinta">¡Quedan {left}!</span>
                    )}
                    {qty > 0 && (
                      <span className="absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-fucsia px-2 text-sm font-bold text-white">{qty}</span>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="line-clamp-2 font-serif font-bold leading-tight">{p.name}</div>
                    <div className="mt-1 font-bold text-fucsia">{money(p.price, 0)}</div>
                  </div>
                </button>
                {picking === p.id && (
                  <div className="absolute inset-x-2 bottom-2 z-10 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-black/10">
                    <div className="mb-1 px-1 text-xs text-gris">¿Qué talla?</div>
                    <div className="flex flex-wrap gap-1">
                      {p.sizes.map((s) => (
                        (() => {
                        const left = leftOf(p, s);
                        const out = left !== null && left <= 0;
                        return (
                          <button key={s} onClick={() => add(p, s)} className={`rounded-full px-3 py-1.5 text-sm ${out ? "bg-lavanda-50 text-lavanda" : "bg-fucsia-50 text-fucsia hover:bg-fucsia hover:text-white"}`}>
                            {s}{left !== null && <span className="ml-1 text-xs opacity-70">{out ? "📅 pedir" : `(${left})`}</span>}
                          </button>
                        );
                      })()
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Pieza suelta / custom */}
          <div className="flex aspect-[4/5] flex-col justify-center rounded-3xl border-2 border-dashed border-lavanda/30 bg-lavanda-50 p-4 text-center">
            {custom ? (
              <div className="space-y-2">
                <input autoFocus value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="¿Qué pieza?" className="input" />
                <input value={custom.price} onChange={(e) => setCustom({ ...custom, price: e.target.value })} placeholder="Precio" inputMode="decimal" className="input" />
                <label className="flex items-center justify-center gap-2 text-xs text-gris">
                  <input type="checkbox" checked={custom.future} onChange={(e) => setCustom({ ...custom, future: e.target.checked })} />
                  📅 se entrega después
                </label>
                <div className="flex gap-1">
                  <button onClick={() => setCustom(null)} className="btn-ghost btn-sm flex-1">Cancelar</button>
                  <button onClick={addCustom} className="btn-primary btn-sm flex-1">Agregar</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setCustom({ name: "", price: "", future: false })} className="font-hand text-lg text-lavanda">
                <span className="block text-4xl">＋</span>pieza suelta o custom
              </button>
            )}
          </div>
        </section>

        {/* Bolsita (escritorio) */}
        <aside className="hidden lg:block">
          <div className="card sticky top-4 max-h-[calc(100vh-2rem)] p-5">{cart}</div>
        </aside>
      </div>

      <footer className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 pb-10 pt-4 text-center sm:flex-row sm:justify-center sm:text-left">
        {qrSvg && <div className="h-28 w-28 rounded-2xl bg-white p-2 ring-1 ring-black/5" dangerouslySetInnerHTML={{ __html: qrSvg }} />}
        <div>
          <div className="font-serif text-xl font-bold">¿Te gustó algo para después?</div>
          <p className="font-hand text-lg text-lavanda">escanea y compra online · síguenos en <span className="text-fucsia">@{instagram}</span></p>
          <p className="mt-1 text-xs text-gris">Aceptamos Yappy, efectivo y tarjeta ✿ made in pty</p>
        </div>
      </footer>

      {/* Bolsita (celular) */}
      <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden">
        {cartOpen ? (
          <div className="fixed inset-0 bg-black/30" onClick={() => setCartOpen(false)}>
            <div onClick={(e) => e.stopPropagation()} className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <button onClick={() => setCartOpen(false)} className="mx-auto mb-3 block h-1.5 w-12 rounded-full bg-black/10" aria-label="Cerrar" />
              {cart}
            </div>
          </div>
        ) : (
          <button
            onClick={() => setCartOpen(true)}
            className="m-3 flex w-[calc(100%-1.5rem)] items-center justify-between rounded-full bg-tinta px-5 py-3.5 text-white shadow-xl"
            style={{ marginBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
          >
            <span>Bolsita{count ? ` · ${count}` : ""}</span>
            <span className="font-bold tabular-nums">{money(total)}</span>
          </button>
        )}
      </div>

      {/* Gasto rápido */}
      {expenseOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 sm:items-center" onClick={() => setExpenseOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <h2 className="font-serif text-xl font-bold">Gasto del pop-up</h2>
            <p className="mb-3 text-sm text-gris">Mesa, transporte, comida, bolsas… queda ligado a este evento.</p>
            <ActionForm action={quickExpense.bind(null, popup.id)} success="Gasto registrado" resetOnSuccess onSuccess={() => setExpenseOpen(false)} className="grid gap-2">
              <input name="concept" required placeholder="¿Qué fue?" className="input" />
              <div className="grid grid-cols-2 gap-2">
                <input name="amount" required inputMode="decimal" placeholder="Monto $" className="input" />
                <select name="category" defaultValue="Otros" className="input">
                  {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <label className="label mt-1">Pagado por</label>
              <select name="paid_by" className="input">{payers.map((p) => <option key={p}>{p}</option>)}</select>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => setExpenseOpen(false)} className="btn-ghost flex-1">Cancelar</button>
                <button className="btn-primary flex-1">Guardar gasto</button>
              </div>
            </ActionForm>
          </div>
        </div>
      )}
    </div>
  );
}
