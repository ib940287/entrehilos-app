-- Email de la clienta (para enviar facturas) y registro de cuándo se envió la factura
alter table customers add column if not exists email text;
alter table orders add column if not exists invoice_sent_at timestamptz;
