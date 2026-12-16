import type { Stage } from "./constants";

export type TeamMember = { id: string; name: string; role: "socio" | "artesana"; active: boolean };
export type Drop = {
  id: string; name: string; start_date: string | null; end_date: string | null;
  goal_units: number | null; status: string; notes: string | null;
};
export type Material = {
  id: string; name: string; category: string; unit: string; unit_cost: number;
  stock: number; min_stock: number; supplier: string | null; notes: string | null;
};
export type Product = {
  /** Pre-order: se vende sin stock, con entrega a futuro (preorder_date = fecha estimada). */
  preorder?: boolean; preorder_date?: string | null;
  id: string; name: string; kind: string; design: string | null; drop_id: string | null;
  price: number; labor_cost: number; sizes: string[]; stock: number | null;
  image_url: string | null; gallery?: string[] | null;
  /** Foto de cada color/variante: { "red fringe": url }. Columna de la migración 0028. */
  variant_photos?: Record<string, string> | null;
  cuanto_url: string | null; description: string | null;
  is_public: boolean; active: boolean; line: ProductLine; collection: string | null;
};
/** Colección = se hace para stock (stock por talla). Custom = base para pedidos únicos, sin stock. */
export type ProductLine = "coleccion" | "custom";
export type StockRow = { product_id: string; size: string; qty: number };
export type Customer = {
  id: string; name: string; phone: string | null; instagram: string | null;
  address: string | null; notes: string | null; email?: string | null;
};
export type OrderItem = {
  id: string; order_id: string; product_id: string | null; design: string | null; size: string | null;
  qty: number; unit_price: number; unit_cost: number | null; stage: Stage; blocked: boolean;
  blocked_reason: string | null; assigned_to: string | null; notes: string | null;
  stage_changed_at: string; created_at: string;
  products?: { name: string; sizes?: string[] | null } | null;
  team_members?: { name: string } | null;
};
export type Order = {
  id: string; number: number; customer_id: string | null; drop_id: string | null; channel: string | null;
  order_date: string; due_date: string | null; delivery_method: "pickup" | "delivery";
  pickup_point: string | null; address: string | null; payment_status: string;
  payment_method: string | null; amount_paid: number; urgent: boolean; notes: string | null;
  created_at: string;
  customers?: { id: string; name: string; phone: string | null; email?: string | null; address?: string | null; instagram?: string | null } | null;
  popup_id?: string | null; invoice_sent_at?: string | null; for_stock?: boolean; pay_token?: string | null;
  drops?: { name: string } | null;
  order_items?: OrderItem[];
};
export type Expense = {
  id: string; date: string; concept: string; supplier: string | null; category: string; amount: number;
  quantity: number | null; scope: string; drop_id: string | null; product_id: string | null;
  material_id: string | null; order_id: string | null; paid_by: string; reimbursed: boolean;
  receipt_url: string | null; notes: string | null;
  drops?: { name: string } | null; products?: { name: string } | null;
  materials?: { name: string } | null; orders?: { number: number } | null;
};
