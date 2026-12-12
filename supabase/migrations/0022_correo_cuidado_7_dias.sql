-- Los pedidos marcados en 0021 (ya entregados, nunca recibieron el correo) pasan a la fecha
-- "no enviado" (2000-01-01), para que no cuenten en la regla de no repetir en 7 días.
update orders set care_sent_at = '2000-01-01T00:00:00Z'
where care_sent_at = '2026-12-12 03:10:13.359048+00';
