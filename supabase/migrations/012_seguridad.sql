-- RentalMundo · Migración 012 · Refuerzos de seguridad y nombre en los mensajes · v1.0

-- 1. Tope de solicitudes sin cuenta por alojamiento: evita que alguien llene el panel de un alojamiento
--    con pedidos falsos cambiando de email (el tope por email ya existía).
create or replace function public.limite_solicitudes_anonimas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null and new.source = 'anda' and new.traveler_id is null then
    if (select count(*) from reservations r
        where r.establishment_id = new.establishment_id and r.source = 'anda' and r.traveler_id is null
          and r.created_at > now() - interval '1 hour') >= 10 then
      raise exception 'Este alojamiento recibió muchas solicitudes seguidas. Probá de nuevo en un rato o escribile por WhatsApp.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists t_limite_solicitudes on public.reservations;
create trigger t_limite_solicitudes before insert on public.reservations
  for each row execute function public.limite_solicitudes_anonimas();

-- 2. Funciones que solo usan cuentas registradas: el público (anon) ya no puede llamarlas.
--    Igual verificaban quién llama por dentro; esto es una segunda barrera.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('estadisticas_alojamiento','mis_huespedes','crear_mi_alojamiento','responder_opinion',
                 'dejar_opinion','cancelar_mi_reserva','vincular_mis_reservas','aprobar_reclamo','rechazar_reclamo','limite_solicitudes_anonimas')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- 3. Los mensajes de error que todavía decían "ANDÁ" pasan a decir "RentalMundo"
do $$
declare f oid;
begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosrc like '%ANDÁ%'
  loop
    execute replace(pg_get_functiondef(f), 'ANDÁ', 'RentalMundo');
  end loop;
end $$;
