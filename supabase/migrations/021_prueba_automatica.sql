-- RentalMundo · Migración 021 · Prueba gratis automática de 30 días del plan Reservá · v1.0
-- Todo alojamiento nuevo arranca con Reservá en prueba por 30 días.
-- Al vencer, effective_plan() lo devuelve solo al plan gratis (Aparecé), sin borrar nada.

create or replace function public.prueba_automatica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Solo la primera suscripción de una organización nueva y solo si entra al plan gratis.
  -- Si la organización ya tiene fila (cambio de plan del admin con on conflict), no se toca.
  if new.plan_code = 'aparece' and new.status = 'activa' and new.current_period_end is null
     and not exists (select 1 from subscriptions s where s.org_id = new.org_id) then
    new.plan_code := 'reserva';
    new.status := 'prueba';
    new.current_period_end := now() + interval '30 days';
  end if;
  return new;
end $$;

drop trigger if exists t_prueba_automatica on public.subscriptions;
create trigger t_prueba_automatica before insert on public.subscriptions
  for each row execute function public.prueba_automatica();

-- Los que se anotaron gratis desde hoy (campaña de mails) también reciben la prueba
update public.subscriptions
set plan_code = 'reserva', status = 'prueba', current_period_end = now() + interval '30 days'
where plan_code = 'aparece' and status = 'activa' and current_period_end is null
  and created_at >= '2026-12-08';

create or replace function public.version_base() returns int
language sql immutable as $$ select 21 $$;
grant execute on function public.version_base to anon, authenticated;
