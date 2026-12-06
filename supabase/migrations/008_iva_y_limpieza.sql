-- =====================================================================
-- ANDÁ · Migración 008 · IVA, limpieza y desglose para la factura · v1.0
-- Cada alojamiento indica si sus precios incluyen IVA, si cobra limpieza y si aplica la
-- bonificación de IVA a turistas extranjeros. Cada reserva guarda el desglose.
-- Correr DESPUÉS de 007. Se puede correr una sola vez.
-- =====================================================================

-- incluido: los precios ya tienen IVA · mas_iva: se suma 21 % · no_aplica: monotributo o exento
alter table public.establishments add column vat_mode text not null default 'incluido' check (vat_mode in ('incluido','mas_iva','no_aplica'));
alter table public.establishments add column cleaning_fee_ars numeric(12,2) not null default 0 check (cleaning_fee_ars >= 0);
-- Responsable inscripto que bonifica el IVA de alojamiento a turistas extranjeros (pago con tarjeta o cuenta del exterior)
alter table public.establishments add column foreign_vat_refund boolean not null default false;

alter table public.reservations add column cleaning_ars numeric(12,2);
alter table public.reservations add column vat_ars numeric(12,2);
alter table public.reservations add column vat_mode text check (vat_mode in ('incluido','mas_iva','no_aplica'));

create or replace function public.cotizar_estadia(p_room uuid, p_in date, p_out date, p_adultos int, p_ninos int default 0, p_plan uuid default null, p_socio boolean default false)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r rooms; v_gratis smallint; v_pagan int; v_base_total numeric := 0; v_base numeric; d date;
        pl rate_plans; pr promotions; v_total numeric; v_socio numeric := 0; es establishments; v_limpieza numeric := 0; v_iva numeric := 0; v_aloj numeric; v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  select * into r from rooms where id = p_room;
  if not found or p_out <= p_in or p_out - p_in > 366 then return null; end if;
  select * into es from establishments where id = r.establishment_id;
  v_gratis := es.kids_free_under;
  v_pagan := greatest(coalesce(p_adultos, 1), 1) + case when v_gratis is null then greatest(coalesce(p_ninos, 0), 0) else 0 end;
  d := p_in;
  while d < p_out loop
    select price_ars into v_base from room_rates where room_id = r.id and starts_on <= d and d < ends_on order by starts_on desc limit 1;
    v_base := coalesce(v_base, r.base_price_ars);
    if v_base is null then return null; end if;
    v_base_total := v_base_total + case r.price_mode
      when 'persona' then v_base * v_pagan
      when 'base_extra' then v_base + greatest(v_pagan - coalesce(r.included_guests, r.capacity), 0) * coalesce(r.extra_person_ars, 0)
      else v_base end;
    v_base := null;
    d := d + 1;
  end loop;
  v_total := v_base_total;
  if p_plan is not null then
    select * into pl from rate_plans where id = p_plan and establishment_id = r.establishment_id and active
      and (cardinality(type_ids) = 0 or r.type_id = any(type_ids));
    if found then v_total := v_total * (1 + pl.adjust_pct / 100); end if;
  end if;
  select * into pr from promotions p
  where p.establishment_id = r.establishment_id and p.active
    and (p.starts_on is null or p_in >= p.starts_on) and (p.ends_on is null or p_in <= p.ends_on)
    and case p.kind
      when 'estadia_larga' then p_out - p_in >= coalesce(p.param, 1)
      when 'anticipada' then p_in - v_hoy >= coalesce(p.param, 0)
      when 'ultimo_minuto' then p_in - v_hoy <= coalesce(p.param, 0)
      else true end
  order by p.pct desc limit 1;
  if found then v_total := v_total * (1 - pr.pct / 100); end if;
  if p_socio then
    v_socio := descuento_socio(r.establishment_id);
    v_total := v_total * (1 - v_socio / 100);
  end if;
  -- Limpieza (por estadía, sin descuentos) e IVA según cómo publica sus precios el alojamiento
  v_aloj := round(v_total);
  v_limpieza := coalesce(es.cleaning_fee_ars, 0);
  if es.vat_mode = 'mas_iva' then
    v_iva := round((v_aloj + v_limpieza) * 0.21);
  elsif es.vat_mode = 'incluido' then
    v_iva := round((v_aloj + v_limpieza) - (v_aloj + v_limpieza) / 1.21);   -- informativo: ya está dentro del precio
  end if;
  return jsonb_build_object('noches', p_out - p_in, 'base', round(v_base_total), 'plan', pl.name, 'ajuste', pl.adjust_pct,
                            'promo', pr.name, 'descuento', pr.pct, 'socio', nullif(v_socio, 0),
                            'alojamiento', v_aloj, 'limpieza', v_limpieza, 'iva_modo', es.vat_mode, 'iva', v_iva,
                            'total', v_aloj + v_limpieza + case when es.vat_mode = 'mas_iva' then v_iva else 0 end);
end $$;

create or replace function public.solicitar_reserva(
  p_slug text, p_room uuid, p_check_in date, p_check_out date, p_adultos int, p_ninos int,
  p_nombre text, p_telefono text, p_notas text, p_plan uuid default null, p_email text default null) returns text
language plpgsql security definer set search_path = public as $$
declare e establishments; r rooms; v_guest uuid; v_code text; v_email text; v_unidad uuid; pl rate_plans; v_cot jsonb;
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
  insert into reservations (establishment_id, room_id, guest_id, traveler_id, check_in, check_out, adults, children,
                            status, source, total_ars, notes, rate_plan_id, rate_plan_name, promo_name, member_discount_pct, cleaning_ars, vat_ars, vat_mode)
  values (e.id, v_unidad, v_guest, auth.uid(), p_check_in, p_check_out, p_adultos, coalesce(p_ninos, 0),
          'pendiente', 'anda', (v_cot->>'total')::numeric, left(p_notas, 2000), p_plan, v_cot->>'plan', v_cot->>'promo', (v_cot->>'socio')::numeric,
          (v_cot->>'limpieza')::numeric, (v_cot->>'iva')::numeric, v_cot->>'iva_modo')
  returning code into v_code;
  return v_code;
end $$;

create or replace function public.ficha_publica(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare e establishments; v jsonb; v_wa boolean; v_ct boolean;
begin
  select * into e from establishments where slug = p_slug and status = 'publicado' and deleted_at is null;
  if not found then return null; end if;
  v_wa := org_has_feature(e.org_id, 'whatsapp');
  v_ct := org_has_feature(e.org_id, 'contacto');
  select jsonb_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'description', e.description, 'city', e.city, 'address', e.address,
    'lat', e.lat, 'lng', e.lng, 'cover_url', e.cover_url, 'amenities', e.amenities, 'policies', e.policies,
    'check_in_time', e.check_in_time, 'check_out_time', e.check_out_time,
    'type_name', (select name from establishment_types where code = e.type_code),
    'province', (select name from provinces where id = e.province_id),
    'whatsapp', case when v_wa then e.whatsapp end,
    'phone', case when v_ct then e.phone end,
    'email', case when v_ct then e.email end,
    'website', case when v_ct then e.website end,
    'informativo', not e.claimed,
    'source_url', case when not e.claimed then e.source_url end,
    'reserva_online', org_has_feature(e.org_id, 'reservas_online'),
    'ninos_gratis_hasta', e.kids_free_under,
    'descuento_socio', descuento_socio(e.id),
    'iva_modo', e.vat_mode, 'limpieza', e.cleaning_fee_ars, 'iva_extranjeros', e.foreign_vat_refund,
    'planes', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'tipos', p.type_ids, 'ajuste', p.adjust_pct,
                 'desayuno', p.breakfast, 'reembolsable', p.refundable, 'cancelacion_dias', p.free_cancel_days, 'min_noches', p.min_nights) order by p.adjust_pct, p.name)
               from rate_plans p where p.establishment_id = e.id and p.active), '[]'::jsonb),
    'promos', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'tipo', p.kind, 'pct', p.pct, 'param', p.param, 'desde', p.starts_on, 'hasta', p.ends_on) order by p.pct desc)
               from promotions p where p.establishment_id = e.id and p.active and (p.ends_on is null or p.ends_on >= current_date)), '[]'::jsonb),
    'puntaje', (select round(avg(v.rating)::numeric, 1) from reviews v where v.establishment_id = e.id and v.status = 'publicada'),
    'opiniones', (select count(*) from reviews v where v.establishment_id = e.id and v.status = 'publicada'),
    'photos', coalesce((select jsonb_agg(f.path order by f.sort, f.created_at) from establishment_photos f where f.establishment_id = e.id), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('author', v.author_name, 'rating', v.rating, 'comment', v.comment,
                 'response', v.response, 'date', v.created_at::date) order by v.created_at desc)
               from (select * from reviews where establishment_id = e.id and status = 'publicada' order by created_at desc limit 30) v), '[]'::jsonb),
    'rooms', coalesce((select jsonb_agg(t.dato order by t.precio nulls last, t.nombre) from (
                 select distinct on (r.type_id) r.type_id, r.type_name as nombre, r.base_price_ars as precio,
                   jsonb_build_object('id', r.id, 'name', r.type_name, 'capacity', r.capacity, 'beds', r.beds, 'description', r.description,
                     'price', r.base_price_ars, 'modo', r.price_mode, 'incluidas', coalesce(r.included_guests, r.capacity), 'extra', r.extra_person_ars,
                     'size', r.size_m2, 'amenities', r.room_amenities, 'min_noches', r.min_nights,
                     'unidades', (select count(*) from rooms u where u.type_id = r.type_id and u.active)) as dato
                 from rooms r where r.establishment_id = e.id and r.active order by r.type_id, r.name) t), '[]'::jsonb)
  ) into v;
  return v;
end $$;

grant execute on function public.cotizar_estadia, public.precio_estadia, public.solicitar_reserva to anon, authenticated;

-- Consulta de reserva sin cuenta: con el desglose
create or replace function public.consultar_reserva(p_code text, p_email text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', r.code, 'status', r.status, 'check_in', r.check_in, 'check_out', r.check_out,
           'adults', r.adults, 'children', r.children, 'total', r.total_ars, 'room', rm.type_name,
           'limpieza', r.cleaning_ars, 'iva', r.vat_ars, 'iva_modo', r.vat_mode,
           'alojamiento', e.name, 'slug', e.slug, 'whatsapp', case when org_has_feature(e.org_id, 'whatsapp') then e.whatsapp end)
  from reservations r join guests g on g.id = r.guest_id join establishments e on e.id = r.establishment_id join rooms rm on rm.id = r.room_id
  where r.code = upper(trim(p_code)) and lower(g.email) = lower(trim(p_email))
$$;
grant execute on function public.consultar_reserva to anon, authenticated;
