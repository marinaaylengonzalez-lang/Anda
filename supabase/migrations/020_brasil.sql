-- RentalMundo · Migración 020 · Alojamientos de Brasil: país, estados y precios en reales · v1.0
-- Requiere la 019 aplicada. Las columnas *_ars guardan el monto en la moneda del alojamiento (pesos o reales).

-- ---------- 1. País de cada provincia o estado; se suman los 27 estados de Brasil ----------
alter table public.provinces add column if not exists pais char(2) not null default 'AR' check (pais in ('AR', 'BR'));
insert into public.provinces (id, name, slug, pais) values
 (101,'Acre','acre','BR'),(102,'Alagoas','alagoas','BR'),(103,'Amapá','amapa','BR'),(104,'Amazonas','amazonas','BR'),
 (105,'Bahia','bahia','BR'),(106,'Ceará','ceara','BR'),(107,'Distrito Federal','distrito-federal','BR'),(108,'Espírito Santo','espirito-santo','BR'),
 (109,'Goiás','goias','BR'),(110,'Maranhão','maranhao','BR'),(111,'Mato Grosso','mato-grosso','BR'),(112,'Mato Grosso do Sul','mato-grosso-do-sul','BR'),
 (113,'Minas Gerais','minas-gerais','BR'),(114,'Pará','para','BR'),(115,'Paraíba','paraiba','BR'),(116,'Paraná','parana','BR'),
 (117,'Pernambuco','pernambuco','BR'),(118,'Piauí','piaui','BR'),(119,'Rio de Janeiro','rio-de-janeiro','BR'),(120,'Rio Grande do Norte','rio-grande-do-norte','BR'),
 (121,'Rio Grande do Sul','rio-grande-do-sul','BR'),(122,'Rondônia','rondonia','BR'),(123,'Roraima','roraima','BR'),(124,'Santa Catarina','santa-catarina','BR'),
 (125,'São Paulo','sao-paulo','BR'),(126,'Sergipe','sergipe','BR'),(127,'Tocantins','tocantins','BR')
on conflict (id) do nothing;

-- ---------- 2. Moneda de cada alojamiento: sale sola del país (Argentina pesos, Brasil reales) ----------
alter table public.establishments add column if not exists moneda char(3) not null default 'ARS' check (moneda in ('ARS', 'BRL'));
create or replace function public.moneda_por_pais() returns trigger
language plpgsql set search_path = public as $$
begin
  new.moneda := case (select pais from provinces where id = new.province_id) when 'BR' then 'BRL' else 'ARS' end;
  return new;
end $$;
drop trigger if exists t_moneda on public.establishments;
create trigger t_moneda before insert or update of province_id on public.establishments
  for each row execute function public.moneda_por_pais();

-- ---------- 3. Señas con Mercado Pago: por ahora solo Argentina ----------
create or replace function public.mp_guardar_cuenta(p_clave text, p_org uuid, p_mp_user bigint, p_titular text,
  p_token text, p_refresh text, p_vence timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  if exists (select 1 from establishments where org_id = p_org and moneda <> 'ARS') then
    raise exception 'El cobro de señas con Mercado Pago por ahora es solo para alojamientos de Argentina.' using errcode = 'P0001';
  end if;
  if not es_dueno(p_org) or not org_has_feature(p_org, 'cobro_mp') then
    raise exception 'Tu plan no incluye cobrar señas con Mercado Pago.' using errcode = '42501';
  end if;
  insert into mp_cuentas (org_id, mp_user_id, titular, token_cifrado, refresh_cifrado, vence)
  values (p_org, p_mp_user, left(trim(p_titular), 120), p_token, p_refresh, p_vence)
  on conflict (org_id) do update set mp_user_id = excluded.mp_user_id, titular = excluded.titular,
    token_cifrado = excluded.token_cifrado, refresh_cifrado = excluded.refresh_cifrado, vence = excluded.vence, conectada_at = now();
end $$;

-- Confirmación automática: con seña solo si el alojamiento cobra en pesos con Mercado Pago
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
    v_estado := case when e.moneda = 'ARS' and org_has_feature(e.org_id, 'cobro_mp') and exists (select 1 from mp_cuentas c where c.org_id = e.org_id)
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

-- Emails y resumen de la reserva: ahora con la moneda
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
    'code', r.code, 'estado', r.status, 'moneda', e.moneda, 'viajero', g.full_name, 'email', g.email, 'telefono', g.phone,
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

create or replace function public.consultar_reserva(p_code text, p_email text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', r.code, 'status', r.status, 'moneda', e.moneda, 'check_in', r.check_in, 'check_out', r.check_out,
           'adults', r.adults, 'children', r.children, 'total', r.total_ars, 'room', rm.type_name, 'tarifa', r.rate_plan_name,
           'limpieza', r.cleaning_ars, 'iva', r.vat_ars, 'iva_modo', r.vat_mode, 'viajero', g.full_name,
           'alojamiento', e.name, 'slug', e.slug, 'foto', e.cover_url,
           'direccion', nullif(concat_ws(', ', e.address, e.city), ''), 'lat', e.lat, 'lng', e.lng,
           'entrada_desde', to_char(e.check_in_time, 'HH24:MI'), 'salida_hasta', to_char(e.check_out_time, 'HH24:MI'),
           'whatsapp', case when org_has_feature(e.org_id, 'whatsapp') then e.whatsapp end,
           'titular', case when org_has_feature(e.org_id, 'cobro_mp') then c.titular end,
           'sena', case when r.status = 'sena_pendiente' and r.total_ars > 0 and e.moneda = 'ARS' and e.status = 'publicado' and org_has_feature(e.org_id, 'cobro_mp')
                        then round(r.total_ars * c.sena_pct / 100.0) end)
  from reservations r join guests g on g.id = r.guest_id join establishments e on e.id = r.establishment_id join rooms rm on rm.id = r.room_id
  left join mp_cuentas c on c.org_id = e.org_id
  where r.code = upper(trim(p_code)) and lower(g.email) = lower(trim(p_email))
$$;
grant execute on function public.consultar_reserva to anon, authenticated;

-- ---------- 4. Versión de la base ----------
create or replace function public.version_base() returns int
language sql immutable as $$ select 20 $$;
grant execute on function public.version_base to anon, authenticated;
