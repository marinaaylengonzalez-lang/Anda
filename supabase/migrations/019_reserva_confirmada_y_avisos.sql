-- RentalMundo · Migración 019 · Administrador con todo, confirmación automática, resumen de reserva y avisos al celular · v1.0
-- Requiere la 018 aplicada.

-- ---------- 1. Administrador: quien creó el alojamiento y los administradores invitados pueden todo ----------
create or replace function public.es_dueno(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(is_member(p_org) and mi_rol(p_org) in ('owner', 'admin'), false) or is_admin()
$$;

-- ---------- 2. Cómo recibe reservas online cada alojamiento ----------
-- false: cada solicitud la confirma el alojamiento · true: se confirman solas (con seña si cobra con Mercado Pago)
alter table public.establishments add column if not exists confirmacion_automatica boolean not null default false;

-- Solicitud de reserva: igual que antes, más la confirmación automática
create or replace function public.solicitar_reserva(
  p_slug text, p_room uuid, p_check_in date, p_check_out date, p_adultos int, p_ninos int,
  p_nombre text, p_telefono text, p_notas text, p_plan uuid default null, p_email text default null) returns text
language plpgsql security definer set search_path = public as $$
declare e establishments; r rooms; v_guest uuid; v_code text; v_email text; v_unidad uuid; pl rate_plans; v_cot jsonb; v_estado text := 'pendiente';
begin
  -- Sin cuenta también se puede reservar: alcanza con nombre, email y teléfono
  if auth.uid() is null then
    if coalesce(p_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 160 then
      raise exception 'Escribí un email válido para recibir la confirmación.' using errcode = 'P0001'; end if;
    if coalesce(regexp_replace(p_telefono, '[^0-9]', '', 'g'), '') !~ '^[0-9]{8,15}$' then
      raise exception 'Escribí un teléfono con código de área para que el alojamiento te contacte.' using errcode = 'P0001'; end if;
    if (select count(*) from reservations x join guests g on g.id = x.guest_id
        where lower(g.email) = lower(p_email) and x.created_at > now() - interval '1 hour') >= 3 then
      raise exception 'Hiciste muchas solicitudes seguidas. Probá de nuevo en un rato.' using errcode = 'P0001'; end if;
  end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'Escribí tu nombre y apellido.' using errcode = 'P0001'; end if;
  select * into e from establishments where slug = p_slug and status = 'publicado' and deleted_at is null;
  if not found then raise exception 'El alojamiento no está disponible.' using errcode = 'P0001'; end if;
  if not org_has_feature(e.org_id, 'reservas_online') then
    raise exception 'Este alojamiento todavía no recibe reservas online.' using errcode = 'P0001'; end if;
  select * into r from rooms where id = p_room and establishment_id = e.id and active;
  if not found then raise exception 'Elegí una habitación válida.' using errcode = 'P0001'; end if;
  if p_check_in < (now() at time zone 'America/Argentina/Buenos_Aires')::date or p_check_out <= p_check_in
     or p_check_out - p_check_in > 60 then
    raise exception 'Revisá las fechas: la entrada no puede ser pasada y la estadía va de 1 a 60 noches.' using errcode = 'P0001'; end if;
  if coalesce(p_adultos, 0) < 1 or coalesce(p_adultos, 0) + coalesce(p_ninos, 0) > r.capacity then
    raise exception 'La habitación admite hasta % personas.', r.capacity using errcode = 'P0001'; end if;
  if p_plan is not null then
    select * into pl from rate_plans where id = p_plan and establishment_id = e.id and active and (cardinality(type_ids) = 0 or r.type_id = any(type_ids));
    if not found then raise exception 'Esa tarifa ya no está disponible para esta habitación.' using errcode = 'P0001'; end if;
    if p_check_out - p_check_in < pl.min_nights then
      raise exception 'La tarifa % pide una estadía mínima de % noches.', pl.name, pl.min_nights using errcode = 'P0001'; end if;
  end if;
  if p_check_out - p_check_in < r.min_nights then
    raise exception 'Esta habitación pide una estadía mínima de % noches.', r.min_nights using errcode = 'P0001'; end if;
  -- Busca una unidad libre del mismo tipo (ej.: cualquiera de las cabañas familiares)
  select u.id into v_unidad from rooms u
  where u.type_id = r.type_id and u.establishment_id = e.id and u.active
    and not exists (select 1 from reservations x where x.room_id = u.id and x.status not in ('pendiente','cancelada')
             and daterange(x.check_in, x.check_out, '[)') && daterange(p_check_in, p_check_out, '[)'))
    and not exists (select 1 from availability_blocks b where b.room_id = u.id
             and daterange(b.starts_on, b.ends_on, '[)') && daterange(p_check_in, p_check_out, '[)'))
    and not exists (select 1 from channel_events c where c.room_id = u.id
             and daterange(c.starts_on, c.ends_on, '[)') && daterange(p_check_in, p_check_out, '[)'))
  order by u.name limit 1;
  if v_unidad is null then raise exception 'No quedan habitaciones de ese tipo libres en esas fechas.' using errcode = 'P0001'; end if;
  if auth.uid() is not null and (select count(*) from reservations where traveler_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Hiciste muchas solicitudes seguidas. Probá de nuevo en un rato.' using errcode = 'P0001'; end if;

  select email into v_email from auth.users where id = auth.uid();
  v_email := coalesce(v_email, lower(trim(p_email)));
  insert into guests (establishment_id, user_id, full_name, email, phone)
  values (e.id, auth.uid(), left(trim(p_nombre), 120), v_email,
          nullif(regexp_replace(coalesce(p_telefono, ''), '[^0-9+ ()-]', '', 'g'), ''))
  returning id into v_guest;
  v_cot := cotizar_estadia(r.id, p_check_in, p_check_out, p_adultos, coalesce(p_ninos, 0), p_plan, auth.uid() is not null);
  -- Confirmación automática: si el alojamiento la eligió, queda confirmada al instante
  -- (o aceptada a la espera de la seña, si cobra señas con Mercado Pago)
  if e.confirmacion_automatica then
    v_estado := case when org_has_feature(e.org_id, 'cobro_mp') and exists (select 1 from mp_cuentas c where c.org_id = e.org_id)
                       and coalesce((v_cot->>'total')::numeric, 0) > 0 then 'sena_pendiente' else 'confirmada' end;
  end if;
  insert into reservations (establishment_id, room_id, guest_id, traveler_id, check_in, check_out, adults, children,
                            status, source, total_ars, notes, rate_plan_id, rate_plan_name, promo_name, member_discount_pct, cleaning_ars, vat_ars, vat_mode)
  values (e.id, v_unidad, v_guest, auth.uid(), p_check_in, p_check_out, p_adultos, coalesce(p_ninos, 0),
          v_estado, 'anda', (v_cot->>'total')::numeric, left(p_notas, 2000), p_plan, v_cot->>'plan', v_cot->>'promo', (v_cot->>'socio')::numeric,
          (v_cot->>'limpieza')::numeric, (v_cot->>'iva')::numeric, v_cot->>'iva_modo')
  returning code into v_code;
  return v_code;
end $$;

grant execute on function public.solicitar_reserva to anon, authenticated;

-- Datos para los emails de una reserva nueva (una sola vez, dentro de los 15 minutos, solo para quien la hizo)
create or replace function public.aviso_nueva_reserva(p_code text, p_email text, p_lang text default 'es') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r reservations; g guests; e establishments; c mp_cuentas;
begin
  select * into r from reservations where code = upper(trim(p_code)) and aviso_enviado_at is null and created_at > now() - interval '15 minutes';
  if not found then return null; end if;
  select * into g from guests where id = r.guest_id;
  if g.email is null or lower(g.email) <> lower(trim(coalesce(p_email, ''))) then return null; end if;
  select * into e from establishments where id = r.establishment_id;
  select * into c from mp_cuentas where org_id = e.org_id;
  update reservations set aviso_enviado_at = now(), lang = case when p_lang in ('es','en','pt') then p_lang else 'es' end where id = r.id;
  return jsonb_build_object(
    'code', r.code, 'estado', r.status, 'viajero', g.full_name, 'email', g.email, 'telefono', g.phone,
    'alojamiento', e.name, 'slug', e.slug, 'email_alojamiento', e.email, 'foto', e.cover_url,
    'direccion', nullif(concat_ws(', ', e.address, e.city), ''), 'entrada_desde', to_char(e.check_in_time, 'HH24:MI'), 'salida_hasta', to_char(e.check_out_time, 'HH24:MI'),
    'whatsapp', case when org_has_feature(e.org_id, 'whatsapp') then e.whatsapp end,
    'avisar_a', coalesce(nullif(e.email, ''), (select u.email from organization_members m join auth.users u on u.id = m.user_id
                                                where m.org_id = e.org_id order by (m.role = 'owner') desc, m.created_at limit 1)),
    'habitacion', (select type_name from rooms where id = r.room_id), 'check_in', r.check_in, 'check_out', r.check_out,
    'adultos', r.adults, 'ninos', r.children, 'total', r.total_ars, 'limpieza', r.cleaning_ars, 'iva', r.vat_ars, 'iva_modo', r.vat_mode,
    'tarifa', r.rate_plan_name, 'notas', r.notes,
    'titular', case when r.status = 'sena_pendiente' then c.titular end,
    'sena', case when r.status = 'sena_pendiente' and r.total_ars > 0 then round(r.total_ars * c.sena_pct / 100.0) end);
end $$;
revoke execute on function public.aviso_nueva_reserva from public;
grant execute on function public.aviso_nueva_reserva to anon, authenticated;

-- Resumen de la reserva para el viajero (código + email): todo lo que necesita para llegar
create or replace function public.consultar_reserva(p_code text, p_email text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', r.code, 'status', r.status, 'check_in', r.check_in, 'check_out', r.check_out,
           'adults', r.adults, 'children', r.children, 'total', r.total_ars, 'room', rm.type_name, 'tarifa', r.rate_plan_name,
           'limpieza', r.cleaning_ars, 'iva', r.vat_ars, 'iva_modo', r.vat_mode, 'viajero', g.full_name,
           'alojamiento', e.name, 'slug', e.slug, 'foto', e.cover_url,
           'direccion', nullif(concat_ws(', ', e.address, e.city), ''), 'lat', e.lat, 'lng', e.lng,
           'entrada_desde', to_char(e.check_in_time, 'HH24:MI'), 'salida_hasta', to_char(e.check_out_time, 'HH24:MI'),
           'whatsapp', case when org_has_feature(e.org_id, 'whatsapp') then e.whatsapp end,
           'titular', case when org_has_feature(e.org_id, 'cobro_mp') then c.titular end,
           'sena', case when r.status = 'sena_pendiente' and r.total_ars > 0 and e.status = 'publicado' and org_has_feature(e.org_id, 'cobro_mp')
                        then round(r.total_ars * c.sena_pct / 100.0) end)
  from reservations r join guests g on g.id = r.guest_id join establishments e on e.id = r.establishment_id join rooms rm on rm.id = r.room_id
  left join mp_cuentas c on c.org_id = e.org_id
  where r.code = upper(trim(p_code)) and lower(g.email) = lower(trim(p_email))
$$;
grant execute on function public.consultar_reserva to anon, authenticated;

-- Para el servidor (con la clave secreta): el resumen de una reserva por su id, para el email de confirmación cuando se paga la seña
create or replace function public.resumen_para_email(p_clave text, p_res uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_email text; v_lang text; v_code text; v_aloj text;
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  select g.email, r.lang, r.code, e.email into v_email, v_lang, v_code, v_aloj
  from reservations r join guests g on g.id = r.guest_id join establishments e on e.id = r.establishment_id where r.id = p_res;
  if v_email is null then return null; end if;
  return jsonb_build_object('resumen', consultar_reserva(v_code, v_email), 'email', v_email, 'lang', v_lang, 'email_alojamiento', v_aloj);
end $$;
revoke execute on function public.resumen_para_email from public;
grant execute on function public.resumen_para_email to anon, authenticated;

-- ---------- 3. Avisos al celular del alojamiento (notificaciones de la app instalada) ----------
create table if not exists public.push_suscripciones (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 600),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.push_suscripciones enable row level security;
drop policy if exists propias on public.push_suscripciones;
create policy propias on public.push_suscripciones for select using (user_id = auth.uid());
revoke all on public.push_suscripciones from anon, authenticated;
grant select on public.push_suscripciones to authenticated;

-- Este celular avisa las reservas nuevas de este alojamiento (administradores y recepción)
create or replace function public.push_activar(p_org uuid, p_endpoint text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not puede_operar(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  if coalesce(p_endpoint, '') !~ '^https://' or char_length(p_endpoint) > 600 then raise exception 'Este navegador no permite avisos.' using errcode = 'P0001'; end if;
  insert into push_suscripciones (endpoint, user_id, org_id) values (p_endpoint, auth.uid(), p_org)
  on conflict (endpoint) do update set user_id = excluded.user_id, org_id = excluded.org_id, created_at = now();
end $$;

create or replace function public.push_desactivar(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_suscripciones where endpoint = p_endpoint and user_id = auth.uid()
$$;
revoke execute on function public.push_activar, public.push_desactivar from public, anon;
grant execute on function public.push_activar, public.push_desactivar to authenticated;

-- Para el servidor (con la clave secreta): a qué celulares avisar una reserva recién hecha
create or replace function public.push_destinos(p_clave text, p_code text) returns setof text
language plpgsql stable security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  return query
    select s.endpoint from reservations r join establishments e on e.id = r.establishment_id
    join push_suscripciones s on s.org_id = e.org_id
    join organization_members m on m.org_id = s.org_id and m.user_id = s.user_id
    where r.code = upper(trim(p_code)) and r.created_at > now() - interval '15 minutes'
      and m.role in ('owner', 'admin', 'recepcion') and (m.role = 'owner' or org_has_feature(e.org_id, 'equipo'));
end $$;

create or replace function public.push_borrar(p_clave text, p_endpoint text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  delete from push_suscripciones where endpoint = p_endpoint;
end $$;
revoke execute on function public.push_destinos, public.push_borrar from public;
grant execute on function public.push_destinos, public.push_borrar to anon, authenticated;

-- ---------- 4. Versión de la base ----------
create or replace function public.version_base() returns int
language sql immutable as $$ select 19 $$;
grant execute on function public.version_base to anon, authenticated;
