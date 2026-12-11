# EntreHilos · gestión interna

App interno de EntreHilos (ropa bordada a mano en Panamá): pedidos, clientes, catálogo con receta de costos, insumos, gastos, dashboard financiero, simulador de costos por drop y una tienda pública que manda a pagar a Cuanto App.

Proyecto independiente: su propio repo, su propia base de datos Supabase y su propio deploy. No comparte nada con otras apps.

## Stack

- Next.js 16 (App Router, Server Actions) + Tailwind 4
- Supabase (Postgres, Auth, Storage)

## Módulos

| Ruta | Qué hace |
|---|---|
| `/` | Tienda pública (se sirve desde `/tienda`; `/tienda` redirige a `/`). Enlace discreto "Acceso" en el footer lleva a `/login` |
| `/admin` | Resumen (solo socios): ventas, cobrado, por cobrar, gastos, resultado, atrasados, tiempo de producción, entregas a tiempo |
| `/pedidos` | Tablero por etapa (Nuevo → Confirmado → En bordado → Listo → Empacado → Entregado), vista por fecha y vista de entregas |
| `/clientes` | Historial y total comprado por cliente |
| `/catalogo` | Productos con receta de costos, margen, link de Cuanto y si se muestran en la tienda |
| `/insumos` | Blanks, beads, cajas y empaque con costo unitario y stock |
| `/drops` | Números de cada drop |
| `/gastos` | Gastos asociados a drop, producto, insumo, pedido o general; reembolsos a socios |
| `/simulador` | Simula costos de un drop y guarda escenarios para comparar |
| `/tienda/...` | Ficha, carrito, checkout y gracias de la tienda pública con carrito y pago con tarjeta (sin login) |
| `/pagar/<token>` | Link de pago de un pedido para la clienta, con tarjeta vía CuboPago (sin login) |

## Reglas que hace el app solo

- La prioridad sale de la fecha de entrega: atrasado, vence en 3 días o menos, a tiempo. "Urgente" se marca a mano.
- Cuando una pieza pasa a "En bordado" se descuentan los insumos de su receta del inventario.
- Cuando se entrega una pieza de un producto con stock (ej. carteras), baja el stock.
- Al registrar la compra de un insumo con cantidad, se suma al stock y se actualiza su costo unitario.
- Cada pieza guarda el costo de receta del momento en que se creó el pedido.

## Tienda con carrito y pago con tarjeta (CuboPago)

La tienda (`/tienda`) tiene barra superior con menú, logo y carrito; inicio con foto grande y filas por categoría; listados en `/tienda?ver=coleccion|custom|todo` o `?tipo=<tipo>`; y ficha de producto con talla, cantidad, "Agregar al carrito" y "Comprar ahora".

**Custom**: precio fijo por tamaño del bordado, con la prenda incluida (Pequeño $50, Mediano $70, Grande $85: `EMBROIDERY_SIZES` en `src/lib/constants.ts`). La clienta elige talla y tamaño, escribe su idea y/o sube una foto de referencia (bucket público `custom-refs`, la sube el servidor). Al pagar, la pieza entra a "En bordado" con la idea en "Diseño" y el link de la foto en las notas.

La clienta abre una pieza, elige talla y la agrega al carrito (se guarda en su teléfono). En `/tienda/checkout` llena nombre, celular, email y entrega (retiro o delivery) y toca **Pagar**: el app revisa precios y stock en la base, crea un pago de un solo uso en CuboPago y la manda a la página segura de Cubo. Al volver a `/tienda/gracias` (o por el webhook) el app confirma el pago con Cubo y recién ahí crea el pedido: pagado, canal "Tienda web", piezas en "Empacado", stock descontado (`stock_reserved`, para que al entregar no se descuente otra vez) y factura enviada. Los carritos abandonados no crean pedidos.

Costo de delivery: $5 fijo (se suma como pieza "Delivery" al pedido). La variable `TIENDA_DELIVERY` lo cambia; `0` = se coordina aparte.

### Link de pago por pedido

Cada pedido tiene un link de pago privado (`/pagar/<token>`) que se le manda a la clienta desde la ficha del pedido (copiar o WhatsApp). Ella toca "Pagar", el app crea un link de un solo uso en CuboPago por lo que falta pagar y la manda a la página segura de Cubo. El app nunca ve ni guarda datos de tarjeta.

El pedido se marca como pagado solo (pasa a "En bordado", descuenta insumos y envía la factura) cuando Cubo confirma el cobro. Se confirma de dos formas: cuando la clienta vuelve al link después de pagar, y con el aviso (webhook) de Cubo en `/api/cubo/webhook`. El aviso no viene firmado, así que el app siempre vuelve a consultar el pago directamente a Cubo antes de marcar nada, y revisa que el monto cobrado sea el correcto.

Para activarlo:
1. Variables en Vercel: `CUBO_API_URL`, `CUBO_API_KEY`, `SUPABASE_SECRET_KEY` (y opcional `APP_URL`).
2. En Cubo Admin → Developers → Agregar Webhook: `https://<tu-dominio>/api/cubo/webhook`.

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
