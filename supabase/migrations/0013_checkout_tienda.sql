-- Checkout de la tienda: el pago con tarjeta se inicia ANTES de que exista el pedido.
-- El carrito y los datos de la clienta viajan en el pago; el pedido se crea solo al confirmarse.
alter table payments alter column order_id drop not null;
alter table payments add column if not exists checkout jsonb;  -- {customer, delivery, lines}

-- Piezas de la Colección vendidas en la tienda: su stock se descuenta al pagar (reserva),
-- así que al pasar a "Entregado" no se vuelve a descontar.
alter table order_items add column if not exists stock_reserved boolean not null default false;
