-- Pop-ups de varios días: date = inicio, end_date = fin (vacío si es de un solo día)
alter table popups add column end_date date;
alter table popups add constraint popups_end_after_start check (end_date is null or end_date >= date);
