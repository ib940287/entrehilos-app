"""Genera SQL para cargar el Excel histórico de EntreHilos (Drop 1, Drop 2, XMAS DROP, gastos, carteras).

Uso: python3 -I scripts/import_excel.py "Entrehilos Gastos.xlsx" > /tmp/seed.sql
El SQL contiene datos de clientes: NO lo subas al repo.
"""
import re
import sys
import uuid
from datetime import date

import openpyxl

wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
out = []


def q(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(round(v, 4))
    return "'" + str(v).replace("'", "''") + "'"


def ins(table, rows):
    if not rows:
        return
    cols = list(rows[0].keys())
    vals = ",\n".join("(" + ",".join(q(r[c]) for c in cols) + ")" for r in rows)
    out.append(f"insert into {table} ({','.join(cols)}) values\n{vals};")


U = lambda: str(uuid.uuid4())

# ---------- Equipo ----------
team = {n: U() for n in ["Ibu", "Khadijah", "Brice", "Celia", "Flor"]}
ins("team_members", [{"id": i, "name": n, "role": "socio" if n in ("Ibu", "Khadijah") else "artesana"} for n, i in team.items()])
alias = {"Khad": "Khadijah", "Brice": "Brice", "Celia": "Celia", "Flor": "Flor"}

# ---------- Drops ----------
drops = {
    "Drop 1": dict(id=U(), name="Drop 1", start_date="2026-04-15", end_date=None, goal_units=50, status="cerrado"),
    "Drop 2": dict(id=U(), name="Drop 2", start_date=None, end_date=None, goal_units=100, status="cerrado"),
    "XMAS DROP": dict(id=U(), name="XMAS DROP", start_date="2026-12-01", end_date="2026-12-24", goal_units=50, status="activo"),
}
ins("drops", [dict(d, notes=None) for d in drops.values()])

# ---------- Insumos (precios del tab DROP 2 - gastos) ----------
M = {}
def mat(key, name, cat, cost, supplier=None, unit="unidad"):
    M[key] = U()
    return {"id": M[key], "name": name, "category": cat, "unit": unit, "unit_cost": cost, "stock": 0, "min_stock": 0, "supplier": supplier}

mats = [
    mat("tshirt", "T-shirt blanco", "Materia prima (blanks)", 262.5 / 25, "Top Level"),
    mat("tank", "Tank top blanco", "Materia prima (blanks)", (287.5 + 75) / 25, "Pull & Bear"),
    mat("denim", "Denim tote", "Materia prima (blanks)", 225 / 25),
    mat("canvas", "Tote canvas / crema", "Materia prima (blanks)", 150 / 25),
    mat("cartera", "Cartera base (compra)", "Materia prima (blanks)", 39.99),
    mat("beads", "Beads (6 colores)", "Insumos de bordado", 111 / 200),
    mat("dtf", "DTF Masternet", "Insumos de bordado", 5.89 / 12),
    mat("caja", "Caja", "Empaque", 4.58, "China"),
    mat("st_fun", "Stickers fun", "Empaque", 1.0),
    mat("st_logo", "Sticker logo", "Empaque", 0.1125),
    mat("tissue", "Papel tissue", "Empaque", 0.15),
    mat("card", "Tarjeta thank you", "Empaque", 0.288),
]
ins("materials", mats)
cost_of = {m["id"]: m["unit_cost"] for m in mats}
PACK = ["caja", "beads", "st_fun", "st_logo", "tissue", "card"]

# ---------- Productos ----------
P = {}
prods, recipe = [], []
def prod(key, name, kind, price, blank, sizes, public=False):
    P[key] = U()
    prods.append({"id": P[key], "name": name, "kind": kind, "price": price, "labor_cost": 0, "sizes": "{" + ",".join(f'"{s}"' for s in sizes) + "}", "stock": None, "is_public": public})
    for m in ([blank] if blank else []) + PACK:
        recipe.append({"product_id": P[key], "material_id": M[m], "qty": 1})

prod("regular", "T-shirt regular fit", "tshirt", 45, "tshirt", ["regular fit"])
prod("oversize", "T-shirt oversize fit", "tshirt", 50, "tshirt", ["oversize fit"])
prod("kids", "T-shirt kids", "tshirt", 35, "tshirt", ["kids"])
prod("tank", "Tank top", "tank", 45, "tank", ["S", "M", "L"])
prod("denim", "Denim tote", "tote", 30, "denim", ["única"])
prod("canvas", "Canvas tote", "tote", 25, "canvas", ["única"])
prod("propio", "Bordado en prenda propia", "otro", 30, None, ["propio"])

# Carteras (tab carteras): modelo único, precio = Opción 1
for r in wb["carteras"].iter_rows(min_row=2, max_row=8, values_only=True):
    name, costo, compare, o1 = r[0], r[1], r[2], r[3]
    if not name or not costo:
        continue
    k = "cartera_" + name.strip()
    P[k] = U()
    prods.append({"id": P[k], "name": f"Cartera {name.strip()}", "kind": "cartera", "price": o1 or 80, "labor_cost": 0, "sizes": "{}", "stock": 1, "is_public": False})
    recipe.append({"product_id": P[k], "material_id": M["cartera"], "qty": 1})
ins("products", prods)
ins("product_materials", recipe)

unit_cost = {}
for pid in P.values():
    unit_cost[pid] = round(sum(cost_of[r["material_id"]] * r["qty"] for r in recipe if r["product_id"] == pid), 2)

def product_for(size):
    s = (size or "").lower()
    if "oversize" in s: return P["oversize"]
    if "regular" in s: return P["regular"]
    if "kids" in s: return P["kids"]
    if "tank" in s: return P["tank"]
    if "denim" in s: return P["denim"]
    if "canvas" in s: return P["canvas"]
    if "propio" in s: return P["propio"]
    return None

def size_for(size):
    s = (size or "").strip()
    m = re.search(r"\((S|M|L)\)", s)
    return m.group(1) if m else (s or None)

# ---------- Clientes y pedidos ----------
customers = {}
cust_rows, order_rows, item_rows = [], [], []
MONTHS = {"dic": 12, "nov": 11, "oct": 10}

def clean_name(raw):
    n = re.sub(r"\(\d{1,2}\s*\w{3}\)", "", raw)
    n = re.sub(r"#\d+|\d+\s*uds|CUPONES\s*\d+|\*+", "", n, flags=re.I)
    n = re.sub(r"\s+\d{1,2}\s+dic", "", n)
    return re.sub(r"\s+", " ", n).strip()

def due_from(raw, year=2026):
    m = re.search(r"(\d{1,2})\s*(dic|nov|oct)", raw, re.I)
    return date(year, MONTHS[m.group(2).lower()], int(m.group(1))).isoformat() if m else None

def customer(name, address):
    key = name.lower()
    if key not in customers:
        customers[key] = U()
        addr = address if address and "pickup" not in address.lower() and "retiro" not in address.lower() and address != "--" else None
        cust_rows.append({"id": customers[key], "name": name, "address": addr})
    return customers[key]

def delivery(address):
    a = (address or "").strip()
    m = re.match(r"(pickup|retiro)\s*\(?([^)]*)\)?", a, re.I)
    if m:
        return "pickup", (m.group(2).strip().title() or None), None
    if not a or a == "--":
        return "pickup", None, None
    return "delivery", None, a

def add_orders(rows, drop, order_date):
    """rows: dicts con name, address, design, size, price, paid, done, sent, status, employee, raw"""
    groups = []
    for r in rows:
        key = (clean_name(r["raw"]).lower(), (r["address"] or "").lower())
        if groups and groups[-1][0] == key:
            groups[-1][1].append(r)
        else:
            groups.append((key, [r]))
    for _, rs in groups:
        first = rs[0]
        name = clean_name(first["raw"])
        cid = customer(name, first["address"])
        method, point, addr = delivery(first["address"])
        total = sum((x["price"] or 0) for x in rs)
        all_paid = all(x["paid"] for x in rs)
        notes = []
        if total == 0:
            notes.append("En el Excel estaba en $0: confirmar si es cortesía, canje o precio por definir.")
        if "cupones" in first["raw"].lower():
            notes.append(first["raw"].strip())
        due = next((due_from(x["raw"]) for x in rs if due_from(x["raw"])), None)
        urgent = any(re.search(r"#\d", x["raw"]) for x in rs)
        oid = U()
        order_rows.append({
            "id": oid, "customer_id": cid, "drop_id": drops[drop]["id"], "channel": None,
            "order_date": order_date, "due_date": due, "delivery_method": method, "pickup_point": point, "address": addr,
            "payment_status": "pagado" if all_paid and total > 0 else ("pendiente" if total > 0 else "cortesia" if all_paid else "pendiente"),
            "amount_paid": total if all_paid else 0, "urgent": urgent, "notes": " ".join(notes) or None,
        })
        for x in rs:
            if x["sent"]:
                stage = "entregado"
            elif x["done"]:
                stage = "listo"
            else:
                stage = {"⏳": "bordado", "✅": "confirmado", "❌": "nuevo", "‼️": "nuevo"}.get(x.get("status") or "", "confirmado" if x["paid"] else "nuevo")
            pid = product_for(x["size"])
            item_rows.append({
                "order_id": oid, "product_id": pid, "design": x["design"], "size": size_for(x["size"]), "qty": 1,
                "unit_price": x["price"] or 0,
                "unit_cost": x.get("cost") if x.get("cost") else unit_cost.get(pid),
                "stage": stage,
                "blocked": x.get("status") == "‼️",
                "blocked_reason": "Marcado ‼️ en el Excel: revisar" if x.get("status") == "‼️" else None,
                "assigned_to": team.get(alias.get(x.get("employee") or "", "")),
            })

def num(v):
    return float(v) if isinstance(v, (int, float)) else None

# Drop 1
ws = wb["DROP 1 - pedidos"]
rows = []
for r in range(4, 45):
    raw = ws[f"C{r}"].value
    if not raw:
        continue
    rows.append(dict(raw=raw, address=ws[f"D{r}"].value, design=ws[f"E{r}"].value, size=ws[f"F{r}"].value,
                     price=num(ws[f"G{r}"].value), cost=num(ws[f"H{r}"].value), paid=bool(ws[f"J{r}"].value),
                     done=bool(ws[f"K{r}"].value), sent=bool(ws[f"L{r}"].value)))
add_orders(rows, "Drop 1", "2026-04-15")

# Drop 2
ws = wb["DROP 2 - pedidos"]
rows = []
for r in range(4, 19):
    raw = ws[f"C{r}"].value
    if not raw:
        continue
    rows.append(dict(raw=raw, address=ws[f"D{r}"].value, design=ws[f"E{r}"].value, size=ws[f"F{r}"].value,
                     price=num(ws[f"G{r}"].value), paid=bool(ws[f"J{r}"].value), done=bool(ws[f"K{r}"].value), sent=bool(ws[f"L{r}"].value)))
add_orders(rows, "Drop 2", "2026-10-01")

# XMAS
ws = wb["XMAS DROP"]
rows = []
for r in range(3, 60):
    raw = ws[f"C{r}"].value
    if not raw:
        continue
    rows.append(dict(raw=raw, address=ws[f"D{r}"].value, status=ws[f"E{r}"].value, employee=ws[f"F{r}"].value,
                     design=ws[f"G{r}"].value, size=ws[f"H{r}"].value, price=num(ws[f"I{r}"].value),
                     paid=bool(ws[f"L{r}"].value), done=bool(ws[f"M{r}"].value), sent=bool(ws[f"N{r}"].value)))
add_orders(rows, "XMAS DROP", "2026-12-01")

ins("customers", cust_rows)
ins("orders", order_rows)
ins("order_items", item_rows)

# ---------- Gastos ----------
exp = []
def e(dt, concept, cat, amount, drop=None, scope=None, qty=None, supplier=None, paid_by="EntreHilos", material=None):
    exp.append({"date": dt, "concept": concept, "supplier": supplier, "category": cat, "amount": round(amount, 2), "quantity": qty,
                "scope": scope or ("insumo" if material else "drop" if drop else "general"),
                "drop_id": drops[drop]["id"] if drop else None, "material_id": M.get(material) if material else None,
                "paid_by": paid_by, "reimbursed": False})

ws = wb["DROP 1 - gastos"]
for r in range(5, 20):
    name, bought, d, total, qty = ws[f"A{r}"].value, ws[f"B{r}"].value, ws[f"C{r}"].value, ws[f"D{r}"].value, ws[f"G{r}"].value
    if not name or not isinstance(total, (int, float)) or not bought:
        continue
    n = name.lower()
    cat = ("Delivery / envíos" if "flete" in n else "Empaque" if ("packaging" in n or "caja" in n or "tarjeta" in n)
           else "Materia prima (blanks)" if "tshirt" in n else "Insumos de bordado")
    e(d.date().isoformat() if d else "2026-04-15", name.strip(), cat, total, drop="Drop 1", qty=qty)

ws = wb["DROP 2 - gastos"]
for r in range(5, 12):
    name, total, qty = ws[f"A{r}"].value, ws[f"D{r}"].value, ws[f"E{r}"].value
    if not name or not isinstance(total, (int, float)):
        continue
    n = name.lower()
    cat = "Empaque" if "caja" in n else "Insumos de bordado" if ("bead" in n or "dtf" in n) else "Materia prima (blanks)"
    e("2026-10-01", name.strip(), cat, total, drop="Drop 2", qty=qty)

ws = wb["Sheet4"]
for r in range(4, 40):
    name, store, who, amount = ws[f"A{r}"].value, ws[f"B{r}"].value, ws[f"C{r}"].value, ws[f"D{r}"].value
    if not name or not isinstance(amount, (int, float)):
        continue
    n = name.lower()
    cat = ("Mano de obra" if "pago brice" in n else "Delivery / envíos" if ("deliv" in n or "deiv" in n) else
           "Comisiones / bancos" if "tarjeta" in n else "Marketing" if "cupon" in n else
           "Materia prima (blanks)" if ("tank" in n or "tshirt" in n) else "Insumos de bordado")
    payer = "Ibu" if (who or "").strip().lower() == "ibu" else "EntreHilos"
    e("2026-12-01", name.strip(), cat, amount, drop="XMAS DROP", supplier=store, paid_by=payer,
      scope="general" if cat in ("Mano de obra", "Comisiones / bancos") else "drop")
ins("expenses", exp)

print("begin;")
print("\n\n".join(out))
print("commit;")
print(f"-- {len(cust_rows)} clientes, {len(order_rows)} pedidos, {len(item_rows)} piezas, {len(exp)} gastos", file=sys.stderr)
