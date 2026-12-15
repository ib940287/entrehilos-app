-- ITBMS (7%) que Cubo cobra sobre su comisión (también sobre la internacional) y 3D Secure aparte.
-- Según el simulador de Cubo, el link de pago es: fee de transacción $0.15 + 3D Secure $0.20
-- (antes guardábamos los dos juntos como $0.35 en link_fee).
alter table cubo_fees add column if not exists itbms_pct numeric(6,3) not null default 7;      -- % ITBMS sobre la comisión
alter table cubo_fees add column if not exists threeds_fee numeric(8,2) not null default 0.20; -- 3D Secure por pago con link
update cubo_fees set link_fee = 0.15 where id = 1 and link_fee = 0.35;
