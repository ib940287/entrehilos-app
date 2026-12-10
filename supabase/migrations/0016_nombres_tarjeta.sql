-- Métodos de pago con tarjeta renombrados: "Tarjeta (POS)" y "Tarjeta (Link)".
update orders set payment_method = 'Tarjeta (POS)' where payment_method = 'Tarjeta (Cubo POS)';
update orders set payment_method = 'Tarjeta (Link)' where payment_method = 'Tarjeta (CuboPago)';
