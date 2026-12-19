"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { quickSale } from "@/app/(app)/pedidos/actions";
import { createExpense } from "@/app/(app)/gastos/actions";
import { CARD_METHOD, CUBO_POS, EXPENSE_CATEGORIES, PICKUP_POINTS } from "@/lib/constants";
import { money, orderNo } from "@/lib/format";
import { ActionForm } from "./ActionForm";
import { toast } from "./toast";
import { ProductOptions } from "./ProductOptions";
import { cash } from "@/lib/cash";
import { CustomerPicker, PickedCustomer } from "./CustomerPicker";

type QProduct = { id: string; name: string; price: number; sizes: string[]; line?: string | null };
type Opt = { id: string; name: string };
type Row = { product_id: string; design: string; size: string; qty: number; price: string };

const METHODS = ["Yappy", "Efectivo", CUBO_POS, CARD_METHOD, "Transferencia"];
const emptyRow = (): Row => ({ product_id: "", design: "", size: "", qty: 1, price: "" });

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 md:items-center" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:max-w-lg md:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold">{title}</h2>
          <button onClick={onClose} className="h-9 w-9 rounded-full bg-black/5 text-lg" aria-label="Cerrar">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid rounded-full bg-black/5 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button
          type="button"
          key={o.key}
          onClick={() => onChange(o.key)}
          className={`rounded-full py-2 text-sm font-medium transition ${value === o.key ? "bg-white text-fucsia shadow-sm" : "text-gris"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SaleForm({ products, fee, interior, onDone }: { products: QProduct[]; fee: number | null; interior: number | null; onDone: () => void }) {
  const [name, setName] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [delivery, setDelivery] = useState<"pickup" | "delivery">("pickup");
  const [pickup, setPickup] = useState(PICKUP_POINTS[0]);
  const [address, setAddress] = useState("");
  const [shipping, setShipping] = useState(fee ? String(fee) : "");
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [paid, setPaid] = useState<"no" | "si">("no");
  const [method, setMethod] = useState("Yappy");
  const [created, setCreated] = useState<{ id: string; number: number } | null>(null);
  const [pending, start] = useTransition();

  const byId = new Map(products.map((p) => [p.id, p]));
  const shippingAmt = delivery === "delivery" ? Number(shipping) || 0 : 0;
  const total = rows.reduce((s, r) => s + (Number(r.price) || 0) * r.qty, 0) + shippingAmt;
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  function pickProduct(i: number, id: string) {
    const p = byId.get(id);
    set(i, { product_id: id, price: p ? String(p.price) : "", size: p?.sizes.length === 1 ? p.sizes[0] : "" });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!picked || !name.trim()) return toast("Primero busca la clienta o créala como nueva.", "error");
    start(async () => {
      const r = await quickSale({
        name, customer_id: customerId, email: email || null, phone: phone || null, delivery,
        pickup_point: pickup, address: address || null, shipping: shippingAmt,
        items: rows.map((r) => ({
          product_id: r.product_id && r.product_id !== "otro" ? r.product_id : null,
          design: r.product_id === "otro" ? r.design || null : null,
          size: r.size || null, qty: r.qty, price: Number(r.price) || 0,
        })),
        paid: paid === "si", payment_method: paid === "si" ? method : null,
      });
      if ("error" in r) return toast(r.error, "error");
      toast(`Pedido #${orderNo(r.number)} registrado ✿`);
      if (r.notice) toast(r.notice);
      if (r.warn) toast(r.warn, "error");
      setCreated(r);
    });
  }

  if (created) {
    return (
      <div className="py-4 text-center">
        <div className="text-5xl">✿</div>
        <p className="mt-2 font-serif text-2xl font-bold">Pedido #{orderNo(created.number)} listo</p>
        <p className="font-hand text-lg text-lavanda">ya quedó guardado</p>
        <div className="mt-5 grid gap-2">
          <a href={`/pedidos/${created.id}/factura`} target="_blank" rel="noreferrer" className="btn-secondary">Ver factura PDF</a>
          <Link href={`/pedidos/${created.id}`} onClick={onDone} className="btn-ghost">Abrir pedido</Link>
          <button
            onClick={() => {
              setCreated(null); setName(""); setCustomerId(null); setPicked(false); setPhone(""); setEmail(""); setAddress(""); setShipping(fee ? String(fee) : ""); setRows([emptyRow()]); setPaid("no");
            }}
            className="btn-primary"
          >
            Otra venta
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      {!picked ? (
        <CustomerPicker
          autoFocus
          required
          onPick={(c, n) => {
            setName(n);
            setCustomerId(c?.id ?? null);
            setPhone(c?.phone ?? "");
            setEmail(c?.email ?? "");
            if (c?.address) setAddress(c.address);
            setPicked(true);
          }}
        />
      ) : (
        <PickedCustomer name={name} isNew={!customerId} onChange={() => { setPicked(false); setCustomerId(null); }} />
      )}
      {picked && <div className="grid grid-cols-2 gap-2">
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Celular (opcional)" inputMode="tel" className="input" />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (opcional)" type="email" inputMode="email" className="input" />
      </div>}

      <Seg value={delivery} onChange={setDelivery} options={[{ key: "pickup", label: "Retiro" }, { key: "delivery", label: "Envío" }]} />
      {delivery === "pickup" ? (
        <div className="flex flex-wrap gap-1.5">
          {PICKUP_POINTS.map((p) => (
            <button type="button" key={p} onClick={() => setPickup(p)} className={`chip ${pickup === p ? "bg-fucsia text-white ring-fucsia" : ""}`}>{p}</button>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {[{ label: "Ciudad", v: fee ?? 5 }, { label: "Interior", v: interior ?? 10 }].map((z) => (
              <button type="button" key={z.label} onClick={() => setShipping(String(z.v))} className={`chip ${Number(shipping) === z.v ? "bg-fucsia text-white ring-fucsia" : ""}`}>{z.label} ${z.v}</button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_5.5rem] gap-2">
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Dirección de envío" className="input" />
            <input value={shipping} onChange={(e) => setShipping(e.target.value)} placeholder="Envío $" aria-label="Costo del envío" inputMode="decimal" className="input text-right" />
          </div>
        </div>
      )}

      <div className="mt-1 space-y-2">
        <div className="label">Piezas</div>
        {rows.map((r, i) => {
          const p = byId.get(r.product_id);
          return (
            <div key={i} className="rounded-2xl bg-black/[.03] p-2">
              <div className="flex gap-2">
                <select value={r.product_id} onChange={(e) => pickProduct(i, e.target.value)} className="input flex-1">
                  <option value="">Elige una pieza…</option>
                  <ProductOptions products={products} label={(p) => `${p.name} · ${money(p.price, 0)}`} />
                  <option value="otro">Otra / custom…</option>
                </select>
                {rows.length > 1 && (
                  <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="px-2 text-gris" aria-label="Quitar">×</button>
                )}
              </div>
              {r.product_id === "otro" && (
                <input value={r.design} onChange={(e) => set(i, { design: e.target.value })} placeholder="¿Qué pieza? ej. tote con nombre" className="input mt-2" />
              )}
              {r.product_id && (
                <div className="mt-2 grid grid-cols-[1fr_auto_5.5rem] items-center gap-2">
                  {p && p.sizes.length > 1 ? (
                    <select value={r.size} onChange={(e) => set(i, { size: e.target.value })} className="input">
                      <option value="">Talla…</option>
                      {p.sizes.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  ) : (
                    <input value={r.size} onChange={(e) => set(i, { size: e.target.value })} placeholder="Talla" className="input" />
                  )}
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => set(i, { qty: Math.max(1, r.qty - 1) })} className="h-9 w-9 rounded-full bg-white ring-1 ring-black/10">−</button>
                    <span className="w-5 text-center tabular-nums">{r.qty}</span>
                    <button type="button" onClick={() => set(i, { qty: r.qty + 1 })} className="h-9 w-9 rounded-full bg-white ring-1 ring-black/10">+</button>
                  </div>
                  <input value={r.price} onChange={(e) => set(i, { price: e.target.value })} placeholder="$" inputMode="decimal" className="input text-right" />
                </div>
              )}
            </div>
          );
        })}
        <button type="button" onClick={() => setRows((rs) => [...rs, emptyRow()])} className="text-sm text-fucsia">+ otra pieza</button>
      </div>

      <Seg value={paid} onChange={setPaid} options={[{ key: "no", label: "Por pagar" }, { key: "si", label: "Ya pagó" }]} />
      {paid === "si" && (
        <div className="flex flex-wrap gap-1.5">
          {METHODS.map((m) => (
            <button type="button" key={m} onClick={() => setMethod(m)} className={`chip ${method === m ? "bg-tinta text-white ring-tinta" : ""}`}>{m}</button>
          ))}
        </div>
      )}

      <button disabled={pending} className="btn-primary mt-2 w-full justify-between py-3 text-base">
        <span>{pending ? "Guardando…" : "Registrar venta"}</span>
        <span className="tabular-nums">{cash(total)}</span>
      </button>
    </form>
  );
}

function ExpenseQuick({ payers, drops, onDone }: { payers: string[]; drops: Opt[]; onDone: () => void }) {
  return (
    <ActionForm action={createExpense} success="Gasto registrado" resetOnSuccess onSuccess={onDone} className="grid gap-3">
      <input name="concept" required placeholder="¿Qué compraste?" className="input" autoFocus />
      <div className="grid grid-cols-2 gap-2">
        <input name="amount" required inputMode="decimal" placeholder="Monto $" className="input" />
        <select name="category" defaultValue="Otros" className="input">
          {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Pagó</label>
          <select name="paid_by" className="input">{payers.map((p) => <option key={p}>{p}</option>)}</select>
        </div>
        <div>
          <label className="label">Drop</label>
          <select name="drop_id" className="input">
            <option value="">General</option>
            {drops.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      </div>
      <button className="btn-primary mt-2 w-full py-3 text-base">Guardar gasto</button>
      <p className="text-center text-xs text-gris">Para recibo o compra de insumos usa Gastos → formulario completo.</p>
    </ActionForm>
  );
}

export function QuickAdd({ products, payers, drops, fee, interior }: { products: QProduct[]; payers: string[]; drops: Opt[]; fee: number | null; interior: number | null }) {
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState<"venta" | "gasto" | null>(null);
  const close = () => setOpen(null);

  return (
    <>
      <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex flex-col items-end gap-2 md:bottom-8 md:right-8">
        {menu && (
          <>
            <button onClick={() => { setOpen("venta"); setMenu(false); }} className="flex items-center gap-2 rounded-full bg-white py-2.5 pl-4 pr-5 font-medium shadow-lg ring-1 ring-black/5">
              <span className="text-fucsia">✿</span> Venta
            </button>
            <button onClick={() => { setOpen("gasto"); setMenu(false); }} className="flex items-center gap-2 rounded-full bg-white py-2.5 pl-4 pr-5 font-medium shadow-lg ring-1 ring-black/5">
              <span className="text-lavanda">$</span> Gasto
            </button>
          </>
        )}
        <button
          onClick={() => setMenu((m) => !m)}
          aria-label="Acciones rápidas"
          className={`flex h-14 w-14 items-center justify-center rounded-full bg-fucsia text-3xl text-white shadow-xl transition hover:bg-fucsia-700 ${menu ? "rotate-45" : ""}`}
        >
          +
        </button>
      </div>
      {menu && <div className="fixed inset-0 z-20" onClick={() => setMenu(false)} />}
      {open === "venta" && <Sheet title="Venta rápida" onClose={close}><SaleForm products={products} fee={fee} interior={interior} onDone={close} /></Sheet>}
      {open === "gasto" && <Sheet title="Gasto rápido" onClose={close}><ExpenseQuick payers={payers} drops={drops} onDone={close} /></Sheet>}
    </>
  );
}
