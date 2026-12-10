-- Tienda con carrito: la clienta ve el stock por talla de las piezas públicas,
-- y el servidor (llave secreta) puede descontar stock al confirmarse un pago.
create policy "stock_publico" on product_stock for select to anon
  using (exists (select 1 from products p where p.id = product_id and p.is_public and p.active));
grant select on product_stock to anon;
grant execute on function public.adjust_stock(uuid, text, int) to service_role;
