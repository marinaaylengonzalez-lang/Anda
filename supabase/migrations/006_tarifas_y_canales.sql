-- =====================================================================
-- ANDÁ · Migración 006 · Tarifas, promociones, descuento ANDÁ, reserva sin cuenta y canales iCal (Booking, Airbnb…) · v1.0
-- Correr DESPUÉS de 005. Se puede correr una sola vez.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Planes tarifarios (como en Booking): variaciones del precio base de cada habitación
--   ej.: "No reembolsable" -10 %, "Con desayuno" +8 %, cancelación gratis hasta 7 días antes
-- ---------------------------------------------------------------------
create table public.rate_plans (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  type_ids uuid[] not null default '{}',              -- vacío = todas las habitaciones
  adjust_pct numeric(5,2) not null default 0 check (adjust_pct between -90 and 300),
  breakfast boolean not null default false,
  refundable boolean not null default true,
  free_cancel_days smallint check (free_cancel_days is null or free_cancel_days between 0 and 365),
  min_nights smallint not null default 1 check (min_nights between 1 and 60),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.rate_plans (establishment_id);

-- Promociones: se aplica la de mayor descuento que corresponda (no se suman)
--   estadia_larga: desde N noches · anticipada: reservando N días antes o más
--   ultimo_minuto: reservando N días antes o menos · oferta: siempre, dentro de las fechas
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  kind text not null check (kind in ('estadia_larga','anticipada','ultimo_minuto','oferta')),
  name text not null check (char_length(name) between 2 and 60),
  pct numeric(5,2) not null check (pct between 1 and 90),
  param smallint check (param is null or param between 0 and 365),
  starts_on date,
  ends_on date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index on public.promotions (establishment_id);

-- Descuento ANDÁ: el alojamiento ofrece un % exclusivo a viajeros con cuenta, con cupo mensual opcional.
-- Quien lo ofrece aparece antes en el buscador.
alter table public.establishments add column member_discount_pct numeric(4,1) not null default 0 check (member_discount_pct between 0 and 50);
alter table public.establishments add column member_discount_quota smallint check (member_discount_quota is null or member_discount_quota between 1 and 1000);
alter table public.reservations add column member_discount_pct numeric(4,1);

alter table public.reservations add column rate_plan_id uuid references public.rate_plans(id) on delete set null;
alter table public.reservations add column rate_plan_name text check (char_length(rate_plan_name) <= 60);
alter table public.reservations add column promo_name text check (char_length(promo_name) <= 60);

-- ---------------------------------------------------------------------
-- Canales (Booking, Airbnb, Expedia, Vrbo, Despegar, Google…) por calendario iCal
-- Cada unidad tiene un enlace propio para exportar su ocupación y puede importar los calendarios de cada canal.
-- ---------------------------------------------------------------------
create table public.room_feeds (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  token uuid not null unique default gen_random_uuid()
);
insert into public.room_feeds (room_id) select id from public.rooms;
create or replace function public.al_crear_habitacion() returns trigger
language plpgsql security definer set search_path = public as $$
begin insert into room_feeds (room_id) values (new.id) on conflict do nothing; return new; end $$;
create trigger t_feed after insert on public.rooms for each row execute function public.al_crear_habitacion();

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  ical_url text not null check (ical_url ~* '^https://[^/[:space:]]+\.[a-z]{2,}(/|\?|$)' and char_length(ical_url) <= 1000),
  last_sync_at timestamptz,
  last_error text check (char_length(last_error) <= 300),
  event_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (room_id, ical_url)
);
create table public.channel_events (
  id bigint generated always as identity primary key,
  channel_id uuid not null references public.channels(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  summary text check (char_length(summary) <= 120),
  uid text check (char_length(uid) <= 200),
  check (ends_on > starts_on)
);
create index on public.channel_events (room_id, starts_on);

-- Clave para la sincronización automática (la tarea programada de Vercel). La carga el admin.
create table public.app_settings (key text primary key, value text not null);

alter table public.rate_plans enable row level security;
alter table public.promotions enable row level security;
alter table public.room_feeds enable row level security;
alter table public.channels enable row level security;
alter table public.channel_events enable row level security;
alter table public.app_settings enable row level security;   -- sin reglas: solo la leen las funciones de la base

create policy publicos on public.rate_plans for select using (
  active and exists (select 1 from establishments e where e.id = establishment_id and e.status = 'publicado' and e.deleted_at is null));
create policy equipo on public.rate_plans for all using (is_member(est_org(establishment_id)) or is_admin())
  with check (is_member(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'tarifas'));
create policy publicas on public.promotions for select using (
  active and exists (select 1 from establishments e where e.id = establishment_id and e.status = 'publicado' and e.deleted_at is null));
create policy equipo on public.promotions for all using (is_member(est_org(establishment_id)) or is_admin())
  with check (is_member(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'tarifas'));
create policy equipo on public.room_feeds for select using (is_member(room_org(room_id)));
create policy equipo on public.channels for all using (is_member(room_org(room_id)) or is_admin())
  with check (is_member(room_org(room_id)) and org_has_feature(room_org(room_id), 'canales'));
create policy equipo on public.channel_events for select using (is_member(room_org(room_id)) or is_admin());

grant select on public.rate_plans, public.promotions to anon;
grant select, insert, update, delete on public.rate_plans, public.promotions, public.channels to authenticated;
grant select on public.room_feeds, public.channel_events to authenticated;

-- Funciones nuevas en los planes pagos
update public.subscription_plans set features = array(select distinct unnest(features || array['tarifas','canales']))
where code in ('reserva','gestiona','pro');

-- ---------------------------------------------------------------------
-- Precio: noches (temporada o base, según cómo cobra) → tarifa elegida → mejor promoción
-- ---------------------------------------------------------------------
drop function if exists public.precio_estadia(uuid, date, date, int, int);

-- % de descuento ANDÁ vigente (0 si no ofrece o si ya usó el cupo del mes)
create or replace function public.descuento_socio(p_est uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select case when e.member_discount_pct > 0 and (e.member_discount_quota is null or (
           select count(*) from reservations r where r.establishment_id = e.id and r.member_discount_pct > 0 and r.status <> 'cancelada'
             and r.created_at >= date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires'
         ) < e.member_discount_quota) then e.member_discount_pct else 0 end
  from establishments e where e.id = p_est
$$;

create or replace function public.cotizar_estadia(p_room uuid, p_in date, p_out date, p_adultos int, p_ninos int default 0, p_plan uuid default null, p_socio boolean default false)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r rooms; v_gratis smallint; v_pagan int; v_base_total numeric := 0; v_base numeric; d date;
        pl rate_plans; pr promotions; v_total numeric; v_socio numeric := 0; v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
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
  return jsonb_build_object('noches', p_out - p_in, 'base', round(v_base_total), 'plan', pl.name, 'ajuste', pl.adjust_pct,
                            'promo', pr.name, 'descuento', pr.pct, 'socio', nullif(v_socio, 0), 'total', round(v_total));
end $$;

create or replace function public.precio_estadia(p_room uuid, p_in date, p_out date, p_adultos int, p_ninos int default 0, p_plan uuid default null, p_socio boolean default false)
returns numeric language sql stable security definer set search_path = public as $$
  select (cotizar_estadia(p_room, p_in, p_out, p_adultos, p_ninos, p_plan, p_socio)->>'total')::numeric
$$;

-- ---------------------------------------------------------------------
-- Reservas: no confirmar fechas que ya vendió otro canal
-- ---------------------------------------------------------------------
create or replace function public.antes_reserva() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_canal text;
begin
  if new.status not in ('pendiente','cancelada') and exists (
    select 1 from availability_blocks b
    where b.room_id = new.room_id and daterange(b.starts_on, b.ends_on, '[)') && daterange(new.check_in, new.check_out, '[)')
  ) then
    raise exception 'Esas fechas están bloqueadas para esta habitación.' using errcode = 'P0001';
  end if;
  -- Solo al tomar fechas nuevas (no al cambiar el estado de una reserva que ya ocupaba esas fechas)
  if new.status not in ('pendiente','cancelada') and (tg_op = 'INSERT' or old.status in ('pendiente','cancelada')
     or new.room_id <> old.room_id or new.check_in <> old.check_in or new.check_out <> old.check_out) then
    select c.name into v_canal from channel_events ev join channels c on c.id = ev.channel_id
    where ev.room_id = new.room_id and daterange(ev.starts_on, ev.ends_on, '[)') && daterange(new.check_in, new.check_out, '[)') limit 1;
    if v_canal is not null then
      raise exception 'Esas fechas ya están ocupadas por una reserva de %. Elegí otra habitación o revisá el calendario.', v_canal using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

-- Reserva online con tarifa elegida
drop function if exists public.solicitar_reserva(text, uuid, date, date, int, int, text, text, text);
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
                            status, source, total_ars, notes, rate_plan_id, rate_plan_name, promo_name, member_discount_pct)
  values (e.id, v_unidad, v_guest, auth.uid(), p_check_in, p_check_out, p_adultos, coalesce(p_ninos, 0),
          'pendiente', 'anda', (v_cot->>'total')::numeric, left(p_notas, 2000), p_plan, v_cot->>'plan', v_cot->>'promo', (v_cot->>'socio')::numeric)
  returning code into v_code;
  return v_code;
end $$;

-- Ficha pública con tarifas y promociones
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

-- ---------------------------------------------------------------------
-- iCal: exportar la ocupación de una unidad (lo leen Booking, Airbnb, etc.) e importar la de cada canal
-- ---------------------------------------------------------------------
create or replace function public.ical_unidad(p_token uuid)
returns table (starts_on date, ends_on date, summary text, uid text)
language sql stable security definer set search_path = public as $$
  with u as (select room_id from room_feeds where token = p_token)
  select r.check_in, r.check_out, 'Reservado', 'anda-r-' || r.id from reservations r, u
    where r.room_id = u.room_id and r.status not in ('pendiente','cancelada') and r.check_out >= current_date - 30
  union all
  select b.starts_on, b.ends_on, 'No disponible', 'anda-b-' || b.id from availability_blocks b, u
    where b.room_id = u.room_id and b.ends_on >= current_date - 30
  union all
  select e.starts_on, e.ends_on, 'No disponible', 'anda-c-' || e.id from channel_events e, u
    where e.room_id = u.room_id and e.ends_on >= current_date - 30
$$;

create or replace function public.guardar_eventos_canal(p_canal uuid, p_eventos jsonb, p_error text default null, p_clave text default null)
returns int
language plpgsql security definer set search_path = public as $$
declare c channels; v_ok boolean; v_n int;
begin
  select * into c from channels where id = p_canal;
  if not found then raise exception 'Canal inexistente.' using errcode = 'P0001'; end if;
  v_ok := (is_member(room_org(c.room_id)) and org_has_feature(room_org(c.room_id), 'canales'))
          or (p_clave is not null and p_clave = (select value from app_settings where key = 'cron_clave'));
  if not v_ok then raise exception 'Sin permiso para sincronizar este canal.' using errcode = '42501'; end if;
  if p_error is not null then
    update channels set last_sync_at = now(), last_error = left(p_error, 300) where id = c.id;
    return 0;
  end if;
  delete from channel_events where channel_id = c.id;
  insert into channel_events (channel_id, room_id, starts_on, ends_on, summary, uid)
  select c.id, c.room_id, (x->>'desde')::date, (x->>'hasta')::date, left(x->>'titulo', 120), left(x->>'uid', 200)
  from jsonb_array_elements(coalesce(p_eventos, '[]'::jsonb)) with ordinality as t(x, n)
  where n <= 2000 and (x->>'desde') ~ '^\d{4}-\d{2}-\d{2}$' and (x->>'hasta') ~ '^\d{4}-\d{2}-\d{2}$'
    and (x->>'hasta')::date > (x->>'desde')::date and (x->>'hasta')::date - (x->>'desde')::date <= 400
    and (x->>'hasta')::date >= current_date - 30;
  get diagnostics v_n = row_count;
  update channels set last_sync_at = now(), last_error = null, event_count = v_n where id = c.id;
  return v_n;
end $$;

create or replace function public.canales_a_sincronizar(p_clave text)
returns table (id uuid, name text, ical_url text)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_clave is null or p_clave is distinct from (select value from app_settings where key = 'cron_clave') then
    raise exception 'Clave inválida.' using errcode = '42501';
  end if;
  return query select c.id, c.name, c.ical_url from channels c where org_has_feature(room_org(c.room_id), 'canales');
end $$;

revoke execute on function public.guardar_eventos_canal, public.canales_a_sincronizar, public.ical_unidad,
  public.cotizar_estadia, public.precio_estadia, public.solicitar_reserva from public;
grant execute on function public.ical_unidad, public.cotizar_estadia, public.precio_estadia, public.guardar_eventos_canal,
  public.canales_a_sincronizar to anon, authenticated;
grant execute on function public.solicitar_reserva, public.descuento_socio to anon, authenticated;

-- ---------------------------------------------------------------------
-- Reserva sin cuenta: consultar el estado con código + email, y sumarla a la cuenta si después se registra
-- ---------------------------------------------------------------------
create or replace function public.consultar_reserva(p_code text, p_email text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', r.code, 'status', r.status, 'check_in', r.check_in, 'check_out', r.check_out,
           'adults', r.adults, 'children', r.children, 'total', r.total_ars, 'room', rm.type_name,
           'alojamiento', e.name, 'slug', e.slug, 'whatsapp', case when org_has_feature(e.org_id, 'whatsapp') then e.whatsapp end)
  from reservations r join guests g on g.id = r.guest_id join establishments e on e.id = r.establishment_id join rooms rm on rm.id = r.room_id
  where r.code = upper(trim(p_code)) and lower(g.email) = lower(trim(p_email))
$$;

create or replace function public.vincular_mis_reservas() returns int
language plpgsql security definer set search_path = public as $$
declare v_email text; v_n int;
begin
  select email into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then return 0; end if;
  update guests set user_id = auth.uid() where user_id is null and lower(email) = lower(v_email);
  update reservations r set traveler_id = auth.uid() from guests g
  where g.id = r.guest_id and r.traveler_id is null and g.user_id = auth.uid();
  get diagnostics v_n = row_count;
  return v_n;
end $$;
grant execute on function public.consultar_reserva to anon, authenticated;
grant execute on function public.vincular_mis_reservas to authenticated;

-- ---------------------------------------------------------------------
-- Buscador: primero destacados, después los que ofrecen descuento ANDÁ, después los alojamientos reales
-- ---------------------------------------------------------------------
drop function public.buscar_alojamientos(smallint, text, text, int, int, int);
create function public.buscar_alojamientos(
  p_provincia smallint default null, p_ciudad text default null, p_tipo text default null,
  p_huespedes int default null, p_limite int default 24, p_desde int default 0)
returns table (slug text, name text, type_name text, province text, city text, resumen text,
               cover_url text, foto text, desde_ars numeric, whatsapp boolean, reserva_online boolean,
               destacado boolean, informativo boolean, puntaje numeric, opiniones int, descuento_socio numeric)
language sql stable security definer set search_path = public as $$
  select e.slug, e.name, t.name, p.name, e.city, left(e.description, 180), e.cover_url,
         (select f.path from establishment_photos f where f.establishment_id = e.id order by f.sort, f.created_at limit 1),
         (select min(r.base_price_ars) from rooms r where r.establishment_id = e.id and r.active
            and (p_huespedes is null or r.capacity >= p_huespedes)),
         org_has_feature(e.org_id, 'whatsapp') and e.whatsapp is not null,
         org_has_feature(e.org_id, 'reservas_online'),
         org_has_feature(e.org_id, 'destacado'),
         not e.claimed,
         (select round(avg(v.rating)::numeric, 1) from reviews v where v.establishment_id = e.id and v.status = 'publicada'),
         (select count(*)::int from reviews v where v.establishment_id = e.id and v.status = 'publicada'),
         descuento_socio(e.id)
  from establishments e
  left join establishment_types t on t.code = e.type_code
  left join provinces p on p.id = e.province_id
  where e.status = 'publicado' and e.deleted_at is null
    and (p_provincia is null or e.province_id = p_provincia)
    and (p_ciudad is null or extensions.unaccent(lower(e.city)) like '%' || extensions.unaccent(lower(p_ciudad)) || '%')
    and (p_tipo is null or e.type_code = p_tipo)
    and (p_huespedes is null or exists (select 1 from rooms r where r.establishment_id = e.id and r.active and r.capacity >= p_huespedes)
         or not exists (select 1 from rooms r where r.establishment_id = e.id))
  order by org_has_feature(e.org_id, 'destacado') desc, (descuento_socio(e.id) > 0) desc, e.claimed desc, e.updated_at desc
  limit least(greatest(p_limite, 1), 48) offset greatest(p_desde, 0)
$$;
grant execute on function public.buscar_alojamientos to anon, authenticated;
