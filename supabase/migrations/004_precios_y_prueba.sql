-- =====================================================================
-- ANDÁ · Migración 004 · Precios por habitación, por persona o con adicional, y planes de prueba · v1.0
-- Correr DESPUÉS de 001, 002 y 003. Se puede correr una sola vez.
-- =====================================================================

-- Cómo cobra cada habitación:
--   habitacion : precio fijo por noche, sin importar cuántos sean
--   persona    : precio por persona por noche
--   base_extra : precio por noche hasta N personas, más un adicional por cada persona extra
alter table public.rooms add column price_mode text not null default 'habitacion' check (price_mode in ('habitacion','persona','base_extra'));
alter table public.rooms add column included_guests smallint check (included_guests is null or included_guests between 1 and 30);
alter table public.rooms add column extra_person_ars numeric(12,2) check (extra_person_ars is null or extra_person_ars >= 0);

-- Edad hasta la que los niños no pagan (vacío = pagan como adultos)
alter table public.establishments add column kids_free_under smallint check (kids_free_under is null or kids_free_under between 1 and 17);

-- Precio total de una estadía: cada noche usa la tarifa de temporada (si hay) o el precio base de la habitación
create or replace function public.precio_estadia(p_room uuid, p_in date, p_out date, p_adultos int, p_ninos int default 0)
returns numeric
language plpgsql stable security definer set search_path = public as $$
declare r rooms; v_gratis smallint; v_pagan int; v_total numeric := 0; v_base numeric; d date;
begin
  select * into r from rooms where id = p_room;
  if not found or p_out <= p_in or p_out - p_in > 366 then return null; end if;
  select kids_free_under into v_gratis from establishments where id = r.establishment_id;
  v_pagan := greatest(coalesce(p_adultos, 1), 1) + case when v_gratis is null then greatest(coalesce(p_ninos, 0), 0) else 0 end;
  d := p_in;
  while d < p_out loop
    select price_ars into v_base from room_rates where room_id = r.id and starts_on <= d and d < ends_on order by starts_on desc limit 1;
    v_base := coalesce(v_base, r.base_price_ars);
    if v_base is null then return null; end if;
    v_total := v_total + case r.price_mode
      when 'persona' then v_base * v_pagan
      when 'base_extra' then v_base + greatest(v_pagan - coalesce(r.included_guests, r.capacity), 0) * coalesce(r.extra_person_ars, 0)
      else v_base end;
    v_base := null;
    d := d + 1;
  end loop;
  return v_total;
end $$;

-- Las solicitudes online usan el nuevo cálculo
create or replace function public.solicitar_reserva(
  p_slug text, p_room uuid, p_check_in date, p_check_out date, p_adultos int, p_ninos int,
  p_nombre text, p_telefono text, p_notas text) returns text
language plpgsql security definer set search_path = public as $$
declare e establishments; r rooms; v_guest uuid; v_code text; v_email text;
begin
  if auth.uid() is null then raise exception 'Ingresá a tu cuenta para pedir una reserva.' using errcode = 'P0001'; end if;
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
  if exists (select 1 from reservations x where x.room_id = r.id and x.status not in ('pendiente','cancelada')
             and daterange(x.check_in, x.check_out, '[)') && daterange(p_check_in, p_check_out, '[)'))
     or exists (select 1 from availability_blocks b where b.room_id = r.id
             and daterange(b.starts_on, b.ends_on, '[)') && daterange(p_check_in, p_check_out, '[)')) then
    raise exception 'La habitación no está disponible en esas fechas.' using errcode = 'P0001'; end if;
  if (select count(*) from reservations where traveler_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Hiciste muchas solicitudes seguidas. Probá de nuevo en un rato.' using errcode = 'P0001'; end if;

  select email into v_email from auth.users where id = auth.uid();
  insert into guests (establishment_id, user_id, full_name, email, phone)
  values (e.id, auth.uid(), left(trim(p_nombre), 120), v_email,
          nullif(regexp_replace(coalesce(p_telefono, ''), '[^0-9+ ()-]', '', 'g'), ''))
  returning id into v_guest;
  insert into reservations (establishment_id, room_id, guest_id, traveler_id, check_in, check_out, adults, children,
                            status, source, total_ars, notes)
  values (e.id, r.id, v_guest, auth.uid(), p_check_in, p_check_out, p_adultos, coalesce(p_ninos, 0),
          'pendiente', 'anda', precio_estadia(r.id, p_check_in, p_check_out, p_adultos, coalesce(p_ninos, 0)), left(p_notas, 2000))
  returning code into v_code;
  return v_code;
end $$;

-- La ficha pública muestra cómo cobra cada habitación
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
    'puntaje', (select round(avg(v.rating)::numeric, 1) from reviews v where v.establishment_id = e.id and v.status = 'publicada'),
    'opiniones', (select count(*) from reviews v where v.establishment_id = e.id and v.status = 'publicada'),
    'photos', coalesce((select jsonb_agg(f.path order by f.sort, f.created_at) from establishment_photos f where f.establishment_id = e.id), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('author', v.author_name, 'rating', v.rating, 'comment', v.comment,
                 'response', v.response, 'date', v.created_at::date) order by v.created_at desc)
               from (select * from reviews where establishment_id = e.id and status = 'publicada' order by created_at desc limit 30) v), '[]'::jsonb),
    'rooms', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'capacity', r.capacity,
                 'beds', r.beds, 'description', r.description, 'price', r.base_price_ars,
                 'modo', r.price_mode, 'incluidas', coalesce(r.included_guests, r.capacity), 'extra', r.extra_person_ars) order by r.base_price_ars nulls last, r.name)
               from rooms r where r.establishment_id = e.id and r.active), '[]'::jsonb)
  ) into v;
  return v;
end $$;

-- Planes de prueba: el estado 'prueba' da todas las funciones del plan hasta la fecha de vencimiento
alter table public.subscriptions drop constraint if exists subscriptions_status_check;
alter table public.subscriptions add constraint subscriptions_status_check check (status in ('activa','prueba','pendiente_pago','vencida','cancelada'));
create or replace function public.effective_plan(p_org uuid) returns public.subscription_plans
language sql stable security definer set search_path = public as $$
  select p.* from subscription_plans p
  where p.code = coalesce((
    select s.plan_code from subscriptions s
    where s.org_id = p_org
      and s.status in ('activa','prueba','pendiente_pago')
      and (s.current_period_end is null or s.current_period_end + make_interval(days => case when s.status = 'prueba' then 0 else s.grace_days end) > now())
  ), 'aparece')
$$;

grant execute on function public.precio_estadia to anon, authenticated;
