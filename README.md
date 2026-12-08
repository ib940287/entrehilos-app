# EntreHilos · gestión interna

App interno de EntreHilos (ropa bordada a mano en Panamá): pedidos, clientes, catálogo con receta de costos, insumos, gastos, dashboard financiero, simulador de costos por drop y una tienda pública que manda a pagar a Cuanto App.

Proyecto independiente: su propio repo, su propia base de datos Supabase y su propio deploy. No comparte nada con otras apps.

## Stack

- Next.js 16 (App Router, Server Actions) + Tailwind 4
- Supabase (Postgres, Auth, Storage)

## Módulos

| Ruta | Qué hace |
|---|---|
| `/` | Resumen: ventas, cobrado, por cobrar, gastos, resultado, atrasados, tiempo de producción, entregas a tiempo |
| `/pedidos` | Tablero por etapa (Nuevo → Confirmado → En bordado → Listo → Empacado → Entregado), vista por fecha y vista de entregas |
| `/clientes` | Historial y total comprado por cliente |
| `/catalogo` | Productos con receta de costos, margen, link de Cuanto y si se muestran en la tienda |
| `/insumos` | Blanks, beads, cajas y empaque con costo unitario y stock |
| `/drops` | Números de cada drop |
| `/gastos` | Gastos asociados a drop, producto, insumo, pedido o general; reembolsos a socios |
| `/simulador` | Simula costos de un drop y guarda escenarios para comparar |
| `/tienda` | Catálogo público para clientes (sin login) |

## Reglas que hace el app solo

- La prioridad sale de la fecha de entrega: atrasado, vence en 3 días o menos, a tiempo. "Urgente" se marca a mano.
- Cuando una pieza pasa a "En bordado" se descuentan los insumos de su receta del inventario.
- Cuando se entrega una pieza de un producto con stock (ej. carteras), baja el stock.
- Al registrar la compra de un insumo con cantidad, se suma al stock y se actualiza su costo unitario.
- Cada pieza guarda el costo de receta del momento en que se creó el pedido.

## Correr en local

```bash
cp .env.example .env.local   # y llena las variables
npm install
npm run dev
```

## Base de datos

Las migraciones están en `supabase/migrations`. Seguridad: solo los correos en la tabla `app_users` pueden ver o editar datos; los visitantes anónimos solo ven productos marcados como públicos.

Para dar acceso a un socio:
1. Supabase → Authentication → Users → Add user (correo + contraseña).
2. `insert into app_users (email, name) values ('correo@ejemplo.com', 'Nombre');`

Recomendado: en Authentication → Sign In / Providers, apagar "Allow new users to sign up".

## Importar el Excel histórico

`scripts/import_excel.py` convierte el Excel viejo a SQL. El resultado contiene datos de clientes: no lo subas al repo.
