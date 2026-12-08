-- RentalMundo · Pruebas de la base: planes, permisos por rol y reservas · v1.0
-- Se corren solas en GitHub (supabase/pruebas/correr.sh). Si una falla, el paso queda en rojo y no se sigue.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

create schema pruebas;
create function pruebas.ok(p_nombre text, p_ok boolean) returns void language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception 'FALLÓ: %', p_nombre; end if;
  raise notice 'ok: %', p_nombre;
end $$;
-- Corre una sentencia y verifica que la base la rechace
create function pruebas.rechaza(p_nombre text, p_sql text, p_estado text default null) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if p_estado is not null and sqlstate <> p_estado then raise exception 'FALLÓ: % (error % en vez de %: %)', p_nombre, sqlstate, p_estado, sqlerrm; end if;
    raise notice 'ok: %', p_nombre; return;
  end;
  raise exception 'FALLÓ (debía rechazarse): %', p_nombre;
end $$;
grant usage on schema pruebas to anon, authenticated;
grant execute on all functions in schema pruebas to anon, authenticated;
create function pruebas.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, false), set_config('role', 'authenticated', false)
$$;

-- Personas de prueba: dueño (lo crea el seed), encargado, recepción y limpieza
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'recepcion@prueba.test'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'limpieza@prueba.test'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'encargado@prueba.test');
select set_config('prueba.org', (select org_id::text from organization_members where user_id = '55555555-5555-5555-5555-555555555555'), false);
select set_config('prueba.est', (select id::text from establishments where org_id = current_setting('prueba.org')::uuid), false);
select set_config('prueba.room', (select id::text from rooms where establishment_id = current_setting('prueba.est')::uuid order by name limit 1), false);
insert into organization_members (org_id, user_id, role) values
  (current_setting('prueba.org')::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 'recepcion'),
  (current_setting('prueba.org')::uuid, 'aaaaaaaa-0000-0000-0000-000000000002', 'limpieza'),
  (current_setting('prueba.org')::uuid, 'aaaaaaaa-0000-0000-0000-000000000003', 'admin');
insert into guests (id, establishment_id, full_name) values ('bbbbbbbb-0000-0000-0000-000000000001', current_setting('prueba.est')::uuid, 'Ana Prueba');
insert into reservations (establishment_id, room_id, guest_id, check_in, check_out, status, adults, children)
values (current_setting('prueba.est')::uuid, current_setting('prueba.room')::uuid, 'bbbbbbbb-0000-0000-0000-000000000001',
        (now() at time zone 'America/Argentina/Buenos_Aires')::date, (now() at time zone 'America/Argentina/Buenos_Aires')::date + 2, 'confirmada', 2, 1);

-- 1. Planes
select pruebas.ok('equipo solo en Gestioná y Pro',
  (select array_agg(code order by rank) from subscription_plans where 'equipo' = any(features)) = '{gestiona,pro}');
select pruebas.ok('versión de la base al día', version_base() >= 20);

-- 2. Con un plan sin equipo, el equipo queda en pausa y el dueño no puede invitar
update subscriptions set plan_code = 'reserva' where org_id = current_setting('prueba.org')::uuid;
select pruebas.como('aaaaaaaa-0000-0000-0000-000000000001');
select pruebas.ok('recepción en pausa no ve reservas', (select count(*) from reservations) = 0);
select pruebas.ok('recepción en pausa ve su membresía', (select count(*) from organization_members) = 1);
select pruebas.como('55555555-5555-5555-5555-555555555555');
select pruebas.ok('el dueño sigue viendo sus reservas', (select count(*) from reservations) = 1);
select pruebas.rechaza('no se invita sin plan con equipo', format('select crear_invitacion(%L, %L, %L)', current_setting('prueba.org'), 'x@prueba.test', 'recepcion'), 'P0001');
reset role;

-- 3. Con Gestioná, cada rol ve y cambia solo lo suyo
update subscriptions set plan_code = 'gestiona' where org_id = current_setting('prueba.org')::uuid;
select pruebas.como('55555555-5555-5555-5555-555555555555');
select pruebas.ok('el dueño invita en Gestioná', length(crear_invitacion(current_setting('prueba.org')::uuid, 'x@prueba.test', 'recepcion')) = 64);

select pruebas.como('aaaaaaaa-0000-0000-0000-000000000001');
select pruebas.ok('recepción ve reservas y huéspedes', (select count(*) from reservations) = 1 and (select count(*) from guests) = 1);
update reservations set status = 'check_in';
select pruebas.ok('recepción marca la llegada', (select status from reservations) = 'check_in');
update rooms set base_price_ars = 1;
select pruebas.ok('recepción no cambia precios', not exists (select 1 from rooms where base_price_ars = 1));
update establishments set name = 'Cambiado por recepción';
select pruebas.ok('recepción no cambia la ficha', not exists (select 1 from establishments where name = 'Cambiado por recepción'));
select pruebas.rechaza('recepción no invita', format('select crear_invitacion(%L, %L, %L)', current_setting('prueba.org'), 'y@prueba.test', 'limpieza'));

select pruebas.como('aaaaaaaa-0000-0000-0000-000000000002');
select pruebas.ok('limpieza no ve reservas ni huéspedes', (select count(*) from reservations) = 0 and (select count(*) from guests) = 0);
select pruebas.ok('limpieza ve su lista', (select count(*) from limpieza_del_dia(current_setting('prueba.est')::uuid)) > 0);
select marcar_limpieza(current_setting('prueba.room')::uuid, 'limpiando');
select pruebas.ok('limpieza marca una unidad', (select limpieza from rooms where id = current_setting('prueba.room')::uuid) = 'limpiando');

reset role;
update subscriptions set plan_code = 'pro' where org_id = current_setting('prueba.org')::uuid;
select pruebas.como('aaaaaaaa-0000-0000-0000-000000000003');
update rooms set base_price_ars = 2 where id = current_setting('prueba.room')::uuid;
select pruebas.ok('un administrador invitado cambia precios', exists (select 1 from rooms where base_price_ars = 2));
select pruebas.ok('un administrador invitado también invita', length(crear_invitacion(current_setting('prueba.org')::uuid, 'z@prueba.test', 'limpieza')) = 64);
reset role;

-- 4. Reservas: la misma unidad no se vende dos veces
select pruebas.como('55555555-5555-5555-5555-555555555555');
select pruebas.rechaza('no se superponen reservas de la misma unidad', format(
  'insert into reservations (establishment_id, room_id, guest_id, check_in, check_out, status, adults, children) values (%L, %L, %L, current_date + 1, current_date + 3, %L, 2, 0)',
  current_setting('prueba.est'), current_setting('prueba.room'), 'bbbbbbbb-0000-0000-0000-000000000001', 'confirmada'), '23P01');
update reservations set status = 'finalizada';
select pruebas.ok('al salir el huésped la unidad queda para limpiar', (select limpieza from rooms where id = current_setting('prueba.room')::uuid) = 'sucia');
reset role;

-- 5. Confirmación automática y resumen para el viajero
update establishments set confirmacion_automatica = true where id = current_setting('prueba.est')::uuid;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select set_config('prueba.codigo', solicitar_reserva(
  (select slug from establishments where id = current_setting('prueba.est')::uuid), current_setting('prueba.room')::uuid,
  current_date + 30, current_date + 32, 2, 0, 'Viajera Prueba', '3757000000', null, null, 'viajera@prueba.test'), false);
reset role;
select pruebas.ok('con confirmación automática la reserva queda confirmada', (select status from reservations where code = current_setting('prueba.codigo')) = 'confirmada');
set role anon;
select pruebas.ok('el viajero ve su resumen con código y email', (consultar_reserva(current_setting('prueba.codigo'), 'viajera@prueba.test')->>'status') = 'confirmada');
select pruebas.ok('con otro email no se ve la reserva', consultar_reserva(current_setting('prueba.codigo'), 'otra@prueba.test') is null);
select pruebas.rechaza('sin la clave del servidor no se leen los celulares a avisar', format('select push_destinos(%L, %L)', 'clave-falsa', current_setting('prueba.codigo')), '42501');
reset role;

-- 6. Brasil: el país define la moneda
update establishments set province_id = 116 where id = current_setting('prueba.est')::uuid;
select pruebas.ok('un alojamiento en Paraná (Brasil) cobra en reales', (select moneda from establishments where id = current_setting('prueba.est')::uuid) = 'BRL');
update establishments set province_id = 14 where id = current_setting('prueba.est')::uuid;
select pruebas.ok('al volver a Misiones cobra en pesos', (select moneda from establishments where id = current_setting('prueba.est')::uuid) = 'ARS');
select pruebas.ok('hay 24 provincias y 27 estados', (select count(*) filter (where pais = 'AR') = 24 and count(*) filter (where pais = 'BR') = 27 from provinces));

\echo 'Todas las pruebas de la base pasaron.'
