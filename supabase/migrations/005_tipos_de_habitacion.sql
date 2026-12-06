-- =====================================================================
-- ANDÁ · Migración 005 · Tipos de habitación con varias unidades (como Booking) · v1.0
-- Un tipo (ej.: "Cabaña familiar") comparte nombre, capacidad, camas, precio y servicios,
-- y tiene una o varias unidades (Cabaña 1, Cabaña 2…). Cada unidad se reserva por separado.
-- Correr DESPUÉS de 004. Se puede correr una sola vez.
-- =====================================================================

alter table public.rooms add column type_id uuid not null default gen_random_uuid();
alter table public.rooms add column type_name text check (char_length(type_name) between 1 and 80);
alter table public.rooms add column size_m2 smallint check (size_m2 is null or size_m2 between 5 and 2000);
alter table public.rooms add column room_amenities text[] not null default '{}';
alter table public.rooms add column min_nights smallint not null default 1 check (min_nights between 1 and 60);
update public.rooms set type_name = name where type_name is null;
alter table public.rooms alter column type_name set not null;
create index on public.rooms (establishment_id, type_id);

-- Borrar unidades (si no tienen reservas: la base no deja borrar una con reservas)
create policy borrar on public.rooms for delete using (is_member(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'reservas'));

-- La reserva online elige sola una unidad libre del tipo pedido y respeta la estadía mínima
create or replace function public.solicitar_reserva(
  p_slug text, p_room uuid, p_check_in date, p_check_out date, p_adultos int, p_ninos int,
  p_nombre text, p_telefono text, p_notas text) returns text
language plpgsql security definer set search_path = public as $$
declare e establishments; r rooms; v_guest uuid; v_code text; v_email text; v_unidad uuid;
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
  if p_check_out - p_check_in < r.min_nights then
    raise exception 'Esta habitación pide una estadía mínima de % noches.', r.min_nights using errcode = 'P0001'; end if;
  -- Busca una unidad libre del mismo tipo (ej.: cualquiera de las cabañas familiares)
  select u.id into v_unidad from rooms u
  where u.type_id = r.type_id and u.establishment_id = e.id and u.active
    and not exists (select 1 from reservations x where x.room_id = u.id and x.status not in ('pendiente','cancelada')
             and daterange(x.check_in, x.check_out, '[)') && daterange(p_check_in, p_check_out, '[)'))
    and not exists (select 1 from availability_blocks b where b.room_id = u.id
             and daterange(b.starts_on, b.ends_on, '[)') && daterange(p_check_in, p_check_out, '[)'))
  order by u.name limit 1;
  if v_unidad is null then raise exception 'No quedan habitaciones de ese tipo libres en esas fechas.' using errcode = 'P0001'; end if;
  if (select count(*) from reservations where traveler_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Hiciste muchas solicitudes seguidas. Probá de nuevo en un rato.' using errcode = 'P0001'; end if;

  select email into v_email from auth.users where id = auth.uid();
  insert into guests (establishment_id, user_id, full_name, email, phone)
  values (e.id, auth.uid(), left(trim(p_nombre), 120), v_email,
          nullif(regexp_replace(coalesce(p_telefono, ''), '[^0-9+ ()-]', '', 'g'), ''))
  returning id into v_guest;
  insert into reservations (establishment_id, room_id, guest_id, traveler_id, check_in, check_out, adults, children,
                            status, source, total_ars, notes)
  values (e.id, v_unidad, v_guest, auth.uid(), p_check_in, p_check_out, p_adultos, coalesce(p_ninos, 0),
          'pendiente', 'anda', precio_estadia(r.id, p_check_in, p_check_out, p_adultos, coalesce(p_ninos, 0)), left(p_notas, 2000))
  returning code into v_code;
  return v_code;
end $$;

-- La ficha pública muestra tipos de habitación (no unidades sueltas)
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
