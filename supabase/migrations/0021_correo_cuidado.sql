-- Correo de cuidado (care tag): se envía una sola vez cuando todo el pedido queda entregado.
alter table orders add column if not exists care_sent_at timestamptz;

-- Los pedidos que ya estaban entregados no lo reciben de golpe.
update orders o set care_sent_at = now()
where care_sent_at is null
  and exists (select 1 from order_items i where i.order_id = o.id)
  and not exists (select 1 from order_items i where i.order_id = o.id and i.stage <> 'entregado');
