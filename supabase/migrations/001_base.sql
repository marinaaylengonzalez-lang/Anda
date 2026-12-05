-- =====================================================================
-- ANDÁ · Migración 001 · Base de datos inicial · v1.1
-- Pegar completo en Supabase → SQL Editor → Run. Se puede correr una sola vez.
-- Incluye: catálogos, planes en USD, cuentas, organizaciones, alojamientos,
-- habitaciones, huéspedes, reservas sin superposición, pagos, bloqueos,
-- auditoría, seguridad por filas (RLS) y funciones públicas.
-- =====================================================================

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function public.tocar_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

create or replace function public.slugify(t text) returns text
language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(extensions.unaccent(coalesce(t,''))), '[^a-z0-9]+', '-', 'g'))
$$;

-- ---------------------------------------------------------------------
-- Catálogos (editables desde Admin)
-- ---------------------------------------------------------------------
create table public.provinces (
  id smallint primary key,
  name text not null unique,
  slug text not null unique
);

create table public.establishment_types (
  code text primary key check (code ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  sort smallint not null default 0,
  active boolean not null default true
);

create table public.subscription_plans (
  code text primary key check (code ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  tagline text,
  usd_price numeric(10,2) not null check (usd_price >= 0),
  max_establishments int not null default 1 check (max_establishments > 0),
  max_photos int check (max_photos is null or max_photos >= 0),   -- null = sin límite práctico
  max_videos int check (max_videos is null or max_videos >= 0),
  max_users int check (max_users is null or max_users > 0),
  features text[] not null default '{}',
  sort smallint not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.exchange_rates (
  id bigint generated always as identity primary key,
  ars_per_usd numeric(12,2) not null check (ars_per_usd > 0),
  source text not null,
  valid_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.exchange_rates (valid_on desc, id desc);

-- ---------------------------------------------------------------------
-- Cuentas y organizaciones
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (phone is null or phone ~ '^[0-9+ ()-]{6,25}$'),
  account_type text not null default 'viajero' check (account_type in ('viajero','alojamiento')),
  is_admin boolean not null default false,
  marketing_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  legal_name text check (char_length(legal_name) <= 160),
  cuit text check (cuit is null or cuit ~ '^[0-9]{11}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.organization_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'staff' check (role in ('owner','admin','staff')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index on public.organization_members (user_id);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organizations(id) on delete cascade,
  plan_code text not null references public.subscription_plans(code),
  status text not null default 'activa' check (status in ('activa','pendiente_pago','vencida','cancelada')),
  current_period_end timestamptz,          -- null = sin vencimiento (plan gratis)
  grace_days int not null default 7 check (grace_days between 0 and 60),
  provider text,
  provider_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Historial de cobros de la suscripción (precio en USD, cobro en pesos)
create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  plan_code text not null references public.subscription_plans(code),
  usd_amount numeric(10,2) not null check (usd_amount >= 0),
  ars_per_usd numeric(12,2) not null check (ars_per_usd > 0),
  ars_amount numeric(14,2) not null check (ars_amount >= 0),
  provider text not null default 'manual',
  provider_ref text unique,
  status text not null default 'aprobado' check (status in ('pendiente','aprobado','rechazado','reintegrado')),
  paid_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Alojamientos, habitaciones, tarifas y bloqueos
-- ---------------------------------------------------------------------
create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,90}$'),
  name text not null check (char_length(name) between 2 and 120),
  type_code text references public.establishment_types(code),
  description text check (char_length(description) <= 5000),
  province_id smallint references public.provinces(id),
  city text check (char_length(city) <= 80),
  address text check (char_length(address) <= 160),
  postal_code text check (postal_code is null or postal_code ~ '^[A-Za-z0-9]{4,8}$'),
  lat numeric(9,6) check (lat between -90 and 90),
  lng numeric(9,6) check (lng between -180 and 180),
  whatsapp text check (whatsapp is null or whatsapp ~ '^[0-9]{8,15}$'),
  phone text check (phone is null or phone ~ '^[0-9+ ()-]{6,25}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website text check (website is null or website ~* '^https?://'),
  check_in_time time,
  check_out_time time,
  policies text check (char_length(policies) <= 4000),
  amenities text[] not null default '{}',
  cover_url text check (cover_url is null or cover_url ~* '^https://'),
  status text not null default 'borrador' check (status in ('borrador','publicado','suspendido')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.establishments (org_id);
create index on public.establishments (status, province_id);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  capacity smallint not null check (capacity between 1 and 30),
  beds text check (char_length(beds) <= 120),
  description text check (char_length(description) <= 1500),
  base_price_ars numeric(12,2) check (base_price_ars is null or base_price_ars >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, establishment_id)
);
create index on public.rooms (establishment_id);

create table public.room_rates (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null check (char_length(name) <= 60),
  starts_on date not null,
  ends_on date not null,
  price_ars numeric(12,2) not null check (price_ars >= 0),
  check (ends_on > starts_on)
);
create index on public.room_rates (room_id, starts_on);

create table public.availability_blocks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  reason text check (char_length(reason) <= 120),
  created_at timestamptz not null default now(),
  check (ends_on > starts_on),
  constraint bloqueos_sin_superposicion exclude using gist (room_id with =, daterange(starts_on, ends_on, '[)') with &&)
);

-- ---------------------------------------------------------------------
-- Huéspedes y reservas
-- ---------------------------------------------------------------------
create table public.guests (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^[0-9+ ()-]{6,25}$'),
  country text check (char_length(country) <= 60),
  notes text check (char_length(notes) <= 2000),
  marketing_consent boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.guests (establishment_id);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  room_id uuid not null,
  guest_id uuid references public.guests(id) on delete set null,
  traveler_id uuid references auth.users(id) on delete set null,
  check_in date not null,
  check_out date not null,
  adults smallint not null check (adults between 1 and 30),
  children smallint not null default 0 check (children between 0 and 30),
  status text not null default 'pendiente' check (status in
    ('pendiente','sena_pendiente','confirmada','parcialmente_pagada','pagada','check_in','finalizada','cancelada')),
  source text not null default 'anda' check (source in ('anda','manual','whatsapp','telefono','otro')),
  total_ars numeric(12,2) check (total_ars is null or total_ars >= 0),
  notes text check (char_length(notes) <= 2000),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in),
  foreign key (room_id, establishment_id) references public.rooms(id, establishment_id),
  -- Ninguna reserva tomada (todo menos pendiente y cancelada) se superpone en la misma habitación
  constraint reservas_sin_superposicion exclude using gist (room_id with =, daterange(check_in, check_out, '[)') with &&)
    where (status not in ('pendiente','cancelada'))
);
create index on public.reservations (establishment_id, check_in);
create index on public.reservations (traveler_id);

create table public.reservation_payments (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  amount_ars numeric(12,2) not null check (amount_ars > 0),
  kind text not null default 'pago' check (kind in ('sena','saldo','pago')),
  method text not null default 'efectivo' check (method in ('efectivo','transferencia','tarjeta','mercadopago','otro')),
  paid_on date not null default current_date,
  provider_ref text unique,
  notes text check (char_length(notes) <= 500),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.reservation_payments (reservation_id);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id uuid,
  action text not null,
  actor uuid default auth.uid(),
  old_data jsonb,
  new_data jsonb,
  at timestamptz not null default now()
);
create index on public.audit_logs (table_name, record_id);

-- ---------------------------------------------------------------------
-- Funciones de permisos (un solo lugar para reglas de plan y pertenencia)
-- ---------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false)
$$;

create or replace function public.is_member(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members where org_id = p_org and user_id = auth.uid())
$$;

create or replace function public.est_org(p_est uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from establishments where id = p_est
$$;

create or replace function public.room_org(p_room uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select e.org_id from rooms r join establishments e on e.id = r.establishment_id where r.id = p_room
$$;

-- Plan vigente: si la suscripción venció y pasó el período de gracia, vuelve al plan gratis.
-- Nunca se borran datos: solo se pausan funciones.
create or replace function public.effective_plan(p_org uuid) returns public.subscription_plans
language sql stable security definer set search_path = public as $$
  select p.* from subscription_plans p
  where p.code = coalesce((
    select s.plan_code from subscriptions s
    where s.org_id = p_org
      and s.status in ('activa','pendiente_pago')
      and (s.current_period_end is null or s.current_period_end + make_interval(days => s.grace_days) > now())
  ), 'aparece')
$$;

create or replace function public.org_has_feature(p_org uuid, p_feature text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_feature = any((public.effective_plan(p_org)).features)
$$;

create or replace function public.current_ars_per_usd() returns numeric
language sql stable security definer set search_path = public as $$
  select ars_per_usd from exchange_rates order by valid_on desc, id desc limit 1
$$;

-- ---------------------------------------------------------------------
-- Disparadores
-- ---------------------------------------------------------------------
create trigger t_upd before update on public.profiles for each row execute function public.tocar_updated_at();
create trigger t_upd before update on public.organizations for each row execute function public.tocar_updated_at();
create trigger t_upd before update on public.subscriptions for each row execute function public.tocar_updated_at();
create trigger t_upd before update on public.establishments for each row execute function public.tocar_updated_at();
create trigger t_upd before update on public.rooms for each row execute function public.tocar_updated_at();
create trigger t_upd before update on public.reservations for each row execute function public.tocar_updated_at();
create trigger t_upd before update on public.subscription_plans for each row execute function public.tocar_updated_at();

-- Auditoría
create or replace function public.auditar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs (table_name, record_id, action, old_data, new_data)
  values (tg_table_name,
          coalesce((case when tg_op = 'DELETE' then old.id else new.id end), null),
          lower(tg_op),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
create trigger t_audit after insert or update or delete on public.reservations for each row execute function public.auditar();
create trigger t_audit after insert or update or delete on public.establishments for each row execute function public.auditar();
create trigger t_audit after insert or update or delete on public.subscriptions for each row execute function public.auditar();
create trigger t_audit after insert or update or delete on public.reservation_payments for each row execute function public.auditar();

-- Alojamientos: slug automático, límite del plan y reglas de publicación
create or replace function public.antes_establecimiento() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_base text; v_max int; v_count int;
begin
  if tg_op = 'INSERT' then
    v_base := left(nullif(slugify(new.name || ' ' || coalesce(new.city, '')), ''), 70);
    if v_base is null or char_length(v_base) < 3 then v_base := 'alojamiento'; end if;
    new.slug := v_base;
    while exists (select 1 from establishments where slug = new.slug) loop
      new.slug := v_base || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
    end loop;
    if not is_admin() and auth.uid() is not null then
      v_max := (effective_plan(new.org_id)).max_establishments;
      select count(*) into v_count from establishments where org_id = new.org_id and deleted_at is null;
      if v_count >= v_max then
        raise exception 'Tu plan permite % alojamiento(s). Pasate a un plan superior para sumar más.', v_max using errcode = 'P0001';
      end if;
    end if;
  else
    if new.org_id <> old.org_id or new.slug <> old.slug then
      if not is_admin() then raise exception 'No se puede cambiar el dueño ni la dirección del alojamiento.' using errcode = 'P0001'; end if;
    end if;
    if (new.status = 'suspendido' or old.status = 'suspendido') and new.status <> old.status and not is_admin() then
      raise exception 'Solo la administración de ANDÁ puede suspender o reactivar un alojamiento.' using errcode = 'P0001';
    end if;
  end if;
  if new.status = 'publicado' and (new.type_code is null or new.province_id is null or coalesce(new.city, '') = ''
     or char_length(coalesce(new.description, '')) < 40) then
    raise exception 'Para publicar completá tipo, provincia, ciudad y una descripción de al menos 40 caracteres.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger t_antes before insert or update on public.establishments for each row execute function public.antes_establecimiento();

-- Reservas: no tomar fechas bloqueadas; habitación activa
create or replace function public.antes_reserva() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status not in ('pendiente','cancelada') and exists (
    select 1 from availability_blocks b
    where b.room_id = new.room_id and daterange(b.starts_on, b.ends_on, '[)') && daterange(new.check_in, new.check_out, '[)')
  ) then
    raise exception 'Esas fechas están bloqueadas para esta habitación.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger t_antes before insert or update on public.reservations for each row execute function public.antes_reserva();

create or replace function public.antes_bloqueo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from reservations r
    where r.room_id = new.room_id and r.status not in ('pendiente','cancelada')
      and daterange(r.check_in, r.check_out, '[)') && daterange(new.starts_on, new.ends_on, '[)')
  ) then
    raise exception 'Ya hay una reserva tomada en esas fechas.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger t_antes before insert or update on public.availability_blocks for each row execute function public.antes_bloqueo();

-- Alta de usuario: perfil y, si es alojamiento, organización + alojamiento en borrador + plan gratis
create or replace function public.al_crear_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_tipo text := case when m->>'account_type' = 'alojamiento' then 'alojamiento' else 'viajero' end;
  v_org uuid;
  v_nombre text := left(nullif(trim(m->>'establishment_name'), ''), 120);
  v_prov smallint;
  v_tipo_est text;
  v_wa text := nullif(regexp_replace(coalesce(m->>'whatsapp', ''), '[^0-9]', '', 'g'), '');
begin
  insert into profiles (id, full_name, phone, account_type, marketing_consent)
  values (new.id, left(nullif(trim(m->>'full_name'), ''), 120),
          nullif(regexp_replace(coalesce(m->>'phone', ''), '[^0-9+ ()-]', '', 'g'), ''),
          v_tipo, coalesce((m->>'marketing_consent')::boolean, false));

  if v_tipo = 'alojamiento' and v_nombre is not null and char_length(v_nombre) >= 2 then
    select id into v_prov from provinces where id::text = m->>'province_id';
    select code into v_tipo_est from establishment_types where code = m->>'type_code' and active;
    if v_wa is not null and char_length(v_wa) not between 8 and 15 then v_wa := null; end if;

    insert into organizations (name) values (v_nombre) returning id into v_org;
    insert into organization_members (org_id, user_id, role) values (v_org, new.id, 'owner');
    insert into subscriptions (org_id, plan_code, status) values (v_org, 'aparece', 'activa');
    insert into establishments (org_id, slug, name, type_code, province_id, city, whatsapp)
    values (v_org, 'tmp', v_nombre, v_tipo_est, v_prov, left(nullif(trim(m->>'city'), ''), 80), v_wa);
  end if;
  return new;
end $$;
create trigger t_al_crear_usuario after insert on auth.users for each row execute function public.al_crear_usuario();

-- ---------------------------------------------------------------------
-- Funciones públicas (las usa la web)
-- ---------------------------------------------------------------------
create or replace function public.buscar_alojamientos(
  p_provincia smallint default null, p_ciudad text default null, p_tipo text default null,
  p_huespedes int default null, p_limite int default 24, p_desde int default 0)
returns table (slug text, name text, type_name text, province text, city text, resumen text,
               cover_url text, desde_ars numeric, whatsapp boolean, reserva_online boolean, destacado boolean)
language sql stable security definer set search_path = public as $$
  select e.slug, e.name, t.name, p.name, e.city, left(e.description, 180), e.cover_url,
         (select min(r.base_price_ars) from rooms r where r.establishment_id = e.id and r.active
            and (p_huespedes is null or r.capacity >= p_huespedes)),
         org_has_feature(e.org_id, 'whatsapp') and e.whatsapp is not null,
         org_has_feature(e.org_id, 'reservas_online'),
         org_has_feature(e.org_id, 'destacado')
  from establishments e
  left join establishment_types t on t.code = e.type_code
  left join provinces p on p.id = e.province_id
  where e.status = 'publicado' and e.deleted_at is null
    and (p_provincia is null or e.province_id = p_provincia)
    and (p_ciudad is null or extensions.unaccent(lower(e.city)) like '%' || extensions.unaccent(lower(p_ciudad)) || '%')
    and (p_tipo is null or e.type_code = p_tipo)
    and (p_huespedes is null or exists (select 1 from rooms r where r.establishment_id = e.id and r.active and r.capacity >= p_huespedes)
         or not exists (select 1 from rooms r where r.establishment_id = e.id))
  order by org_has_feature(e.org_id, 'destacado') desc, e.updated_at desc
  limit least(greatest(p_limite, 1), 48) offset greatest(p_desde, 0)
$$;

create or replace function public.ficha_publica(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare e establishments; v jsonb; v_wa boolean; v_ct boolean;
begin
  select * into e from establishments where slug = p_slug and status = 'publicado' and deleted_at is null;
  if not found then return null; end if;
  v_wa := org_has_feature(e.org_id, 'whatsapp');
  v_ct := org_has_feature(e.org_id, 'contacto');
  select jsonb_build_object(
    'slug', e.slug, 'name', e.name, 'description', e.description, 'city', e.city, 'address', e.address,
    'lat', e.lat, 'lng', e.lng, 'cover_url', e.cover_url, 'amenities', e.amenities, 'policies', e.policies,
    'check_in_time', e.check_in_time, 'check_out_time', e.check_out_time,
    'type_name', (select name from establishment_types where code = e.type_code),
    'province', (select name from provinces where id = e.province_id),
    'whatsapp', case when v_wa then e.whatsapp end,
    'phone', case when v_ct then e.phone end,
    'email', case when v_ct then e.email end,
    'website', case when v_ct then e.website end,
    'reserva_online', org_has_feature(e.org_id, 'reservas_online'),
    'rooms', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'capacity', r.capacity,
                 'beds', r.beds, 'description', r.description, 'price', r.base_price_ars) order by r.base_price_ars nulls last, r.name)
               from rooms r where r.establishment_id = e.id and r.active), '[]'::jsonb)
  ) into v;
  return v;
end $$;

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
          'pendiente', 'anda', r.base_price_ars * (p_check_out - p_check_in), left(p_notas, 2000))
  returning code into v_code;
  return v_code;
end $$;

create or replace function public.cancelar_mi_reserva(p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update reservations set status = 'cancelada'
  where code = p_code and traveler_id = auth.uid() and status in ('pendiente','sena_pendiente');
  if not found then raise exception 'No se puede cancelar esta reserva desde acá. Escribile al alojamiento.' using errcode = 'P0001'; end if;
end $$;

-- ---------------------------------------------------------------------
-- Seguridad por filas (RLS)
-- ---------------------------------------------------------------------
alter table public.provinces enable row level security;
alter table public.establishment_types enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_payments enable row level security;
alter table public.establishments enable row level security;
alter table public.rooms enable row level security;
alter table public.room_rates enable row level security;
alter table public.availability_blocks enable row level security;
alter table public.guests enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_payments enable row level security;
alter table public.audit_logs enable row level security;

-- Catálogos: lectura pública, escritura solo admin
create policy lectura on public.provinces for select using (true);
create policy lectura on public.establishment_types for select using (true);
create policy lectura on public.subscription_plans for select using (true);
create policy lectura on public.exchange_rates for select using (true);
create policy admin on public.provinces for all using (is_admin()) with check (is_admin());
create policy admin on public.establishment_types for all using (is_admin()) with check (is_admin());
create policy admin on public.subscription_plans for all using (is_admin()) with check (is_admin());
create policy admin on public.exchange_rates for all using (is_admin()) with check (is_admin());

-- Perfiles: cada uno el suyo
create policy propio on public.profiles for select using (id = auth.uid() or is_admin());
create policy editar_propio on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, marketing_consent) on public.profiles to authenticated;

-- Organizaciones y equipo
create policy miembros on public.organizations for select using (is_member(id) or is_admin());
create policy editar on public.organizations for update using (
  exists (select 1 from organization_members m where m.org_id = organizations.id and m.user_id = auth.uid() and m.role in ('owner','admin')))
  with check (true);
create policy ver_equipo on public.organization_members for select using (is_member(org_id) or is_admin());

-- Suscripciones: el alojamiento ve la suya; cambios solo desde el servidor o admin
create policy ver on public.subscriptions for select using (is_member(org_id) or is_admin());
create policy admin on public.subscriptions for all using (is_admin()) with check (is_admin());
create policy ver on public.subscription_payments for select using (is_member(org_id) or is_admin());
create policy admin on public.subscription_payments for all using (is_admin()) with check (is_admin());

-- Alojamientos: público si está publicado; el equipo ve y edita los suyos
create policy publicos on public.establishments for select using (status = 'publicado' and deleted_at is null);
create policy equipo on public.establishments for select using (is_member(org_id) or is_admin());
create policy crear on public.establishments for insert with check (is_member(org_id));
create policy editar on public.establishments for update using (is_member(org_id) or is_admin()) with check (is_member(org_id) or is_admin());

-- Habitaciones, tarifas y bloqueos: requieren el gestor de reservas del plan
create policy publicas on public.rooms for select using (
  active and exists (select 1 from establishments e where e.id = establishment_id and e.status = 'publicado' and e.deleted_at is null));
create policy equipo on public.rooms for select using (is_member(est_org(establishment_id)) or is_admin());
create policy crear on public.rooms for insert with check (
  is_member(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'reservas'));
create policy editar on public.rooms for update using (is_member(est_org(establishment_id)))
  with check (is_member(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'reservas'));

create policy equipo on public.room_rates for all using (is_member(room_org(room_id)))
  with check (is_member(room_org(room_id)) and org_has_feature(room_org(room_id), 'reservas'));
create policy equipo on public.availability_blocks for all using (is_member(room_org(room_id)))
  with check (is_member(room_org(room_id)) and org_has_feature(room_org(room_id), 'reservas'));

-- Huéspedes: solo el equipo del alojamiento
create policy equipo on public.guests for all using (is_member(est_org(establishment_id)))
  with check (is_member(est_org(establishment_id)));

-- Reservas: el equipo las gestiona; el viajero ve las suyas
create policy equipo on public.reservations for select using (is_member(est_org(establishment_id)) or is_admin());
create policy viajero on public.reservations for select using (traveler_id = auth.uid());
create policy crear on public.reservations for insert with check (
  is_member(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'reservas'));
create policy editar on public.reservations for update using (is_member(est_org(establishment_id)))
  with check (is_member(est_org(establishment_id)));

create policy equipo on public.reservation_payments for all using (
  exists (select 1 from reservations r where r.id = reservation_id and is_member(est_org(r.establishment_id))))
  with check (exists (select 1 from reservations r where r.id = reservation_id and is_member(est_org(r.establishment_id))
                      and org_has_feature(est_org(r.establishment_id), 'reservas')));

create policy admin on public.audit_logs for select using (is_admin());

grant execute on function public.buscar_alojamientos, public.ficha_publica, public.current_ars_per_usd to anon, authenticated;
grant execute on function public.solicitar_reserva, public.cancelar_mi_reserva, public.effective_plan, public.org_has_feature to authenticated;

-- ---------------------------------------------------------------------
-- Datos iniciales
-- ---------------------------------------------------------------------
insert into public.provinces (id, name, slug) values
 (1,'Ciudad Autónoma de Buenos Aires','caba'),(2,'Buenos Aires','buenos-aires'),(3,'Catamarca','catamarca'),
 (4,'Chaco','chaco'),(5,'Chubut','chubut'),(6,'Córdoba','cordoba'),(7,'Corrientes','corrientes'),
 (8,'Entre Ríos','entre-rios'),(9,'Formosa','formosa'),(10,'Jujuy','jujuy'),(11,'La Pampa','la-pampa'),
 (12,'La Rioja','la-rioja'),(13,'Mendoza','mendoza'),(14,'Misiones','misiones'),(15,'Neuquén','neuquen'),
 (16,'Río Negro','rio-negro'),(17,'Salta','salta'),(18,'San Juan','san-juan'),(19,'San Luis','san-luis'),
 (20,'Santa Cruz','santa-cruz'),(21,'Santa Fe','santa-fe'),(22,'Santiago del Estero','santiago-del-estero'),
 (23,'Tierra del Fuego','tierra-del-fuego'),(24,'Tucumán','tucuman');

insert into public.establishment_types (code, name, sort) values
 ('hotel','Hotel',1),('hotel-boutique','Hotel boutique',2),('hosteria','Hostería',3),('hostal','Hostal',4),
 ('hostel','Hostel',5),('cabana','Cabaña',6),('apart-hotel','Apart hotel',7),('departamento','Departamento turístico',8),
 ('casa','Casa de alquiler turístico',9),('posada','Posada',10),('lodge','Lodge',11),('camping','Camping',12),
 ('glamping','Glamping',13),('complejo','Complejo turístico',14),('resort','Resort',15),('rural','Alojamiento rural',16),
 ('otro','Otros',17);

insert into public.exchange_rates (ars_per_usd, source, valid_on) values (1640, 'Dólar oficial Banco Nación, venta', '2026-12-02');

-- ---------------------------------------------------------------------
-- Alta de alojamiento para una cuenta que ya existe (ej.: se registró como viajero)
-- ---------------------------------------------------------------------
create or replace function public.crear_mi_alojamiento(p_nombre text, p_tipo text, p_provincia smallint, p_ciudad text) returns text
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_slug text;
begin
  if auth.uid() is null then raise exception 'Ingresá a tu cuenta.' using errcode = 'P0001'; end if;
  if exists (select 1 from organization_members where user_id = auth.uid()) then
    raise exception 'Tu cuenta ya tiene un alojamiento. Para sumar otro usá tu panel.' using errcode = 'P0001'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'Escribí el nombre del alojamiento.' using errcode = 'P0001'; end if;
  insert into organizations (name) values (left(trim(p_nombre), 120)) returning id into v_org;
  insert into organization_members (org_id, user_id, role) values (v_org, auth.uid(), 'owner');
  insert into subscriptions (org_id, plan_code, status) values (v_org, 'aparece', 'activa');
  insert into establishments (org_id, slug, name, type_code, province_id, city)
  values (v_org, 'tmp', left(trim(p_nombre), 120),
          (select code from establishment_types where code = p_tipo and active),
          (select id from provinces where id = p_provincia), left(nullif(trim(p_ciudad), ''), 80))
  returning slug into v_slug;
  update profiles set account_type = 'alojamiento' where id = auth.uid();
  return v_slug;
end $$;
grant execute on function public.crear_mi_alojamiento to authenticated;

-- ---------------------------------------------------------------------
-- Pedidos de cambio de plan (mientras el cobro online con Mercado Pago no esté configurado)
-- ---------------------------------------------------------------------
create table public.plan_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  plan_code text not null references public.subscription_plans(code),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null default 'pendiente' check (status in ('pendiente','resuelto','descartado')),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now()
);
alter table public.plan_requests enable row level security;
create policy ver on public.plan_requests for select using (is_member(org_id) or is_admin());
create policy pedir on public.plan_requests for insert with check (is_member(org_id) and created_by = auth.uid());
create policy admin on public.plan_requests for update using (is_admin()) with check (is_admin());

-- =====================================================================
-- Ampliación v1.1: planes en pesos, fotos, opiniones, perfiles informativos y reclamos
-- =====================================================================

-- Precio fijo en pesos (si está cargado, manda sobre el precio en USD)
alter table public.subscription_plans add column ars_price numeric(12,2) check (ars_price is null or ars_price >= 0);

insert into public.subscription_plans (code, name, tagline, usd_price, ars_price, max_establishments, max_photos, max_videos, max_users, sort, features) values
 ('aparece','Aparecé','Que te encuentren',0,0,1,0,0,1,1,'{}'),
 ('conecta','Conectá','Que te escriban',9,15000,1,15,0,1,2,'{whatsapp,contacto,fotos,promociones,estadisticas_basicas}'),
 ('reserva','Reservá','Que te reserven',18,30000,1,30,0,2,3,'{whatsapp,contacto,fotos,promociones,estadisticas_basicas,reservas,reservas_online,responder_resenas,chat_basico,estadisticas_reservas}'),
 ('gestiona','Gestioná','Que manejes todo',30,50000,1,60,3,10,4,'{whatsapp,contacto,fotos,promociones,estadisticas_basicas,reservas,reservas_online,responder_resenas,chat_basico,estadisticas_reservas,chat_completo,crm,portal_huesped,tareas,finanzas,automatizaciones,web_propia,reportes_ocupacion}'),
 ('pro','Pro','Varios alojamientos, un solo panel',49,80000,10,null,null,null,5,'{whatsapp,contacto,fotos,promociones,estadisticas_basicas,reservas,reservas_online,responder_resenas,chat_basico,estadisticas_reservas,chat_completo,crm,portal_huesped,tareas,finanzas,automatizaciones,web_propia,reportes_ocupacion,multi,destacado,publicidad,ai,tarifas_en_bloque,reportes_comparados,pagina_marca,grupos,soporte_prioritario}');

-- Perfiles informativos (catálogo de ANDÁ) que el dueño puede reclamar
alter table public.establishments add column claimed boolean not null default true;
alter table public.establishments add column source text check (char_length(source) <= 200);
alter table public.establishments add column source_url text check (source_url is null or source_url ~* '^https?://');
alter table public.establishments add column verified_on date;

-- Organización interna que contiene los perfiles informativos (sin miembros; la administra el admin)
insert into public.organizations (id, name) values ('00000000-0000-0000-0000-00000000a0da', 'ANDÁ · Catálogo');
insert into public.subscriptions (org_id, plan_code, status) values ('00000000-0000-0000-0000-00000000a0da', 'aparece', 'activa');

-- ---------------------------------------------------------------------
-- Fotos (Supabase Storage, carpeta por alojamiento) con límite por plan
-- ---------------------------------------------------------------------
create table public.establishment_photos (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  path text not null unique check (path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$'),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.establishment_photos (establishment_id, sort);

create or replace function public.puede_subir_foto(p_est text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_est uuid; v_org uuid; v_max int; v_n int;
begin
  if p_est !~ '^[0-9a-f-]{36}$' then return false; end if;
  v_est := p_est::uuid;
  v_org := est_org(v_est);
  if v_org is null or not is_member(v_org) or not org_has_feature(v_org, 'fotos') then return false; end if;
  v_max := (effective_plan(v_org)).max_photos;
  if v_max is null then return true; end if;
  select count(*) into v_n from establishment_photos where establishment_id = v_est;
  return v_n < v_max;
end $$;

alter table public.establishment_photos enable row level security;
create policy publicas on public.establishment_photos for select using (
  exists (select 1 from establishments e where e.id = establishment_id and e.status = 'publicado' and e.deleted_at is null));
create policy equipo on public.establishment_photos for select using (is_member(est_org(establishment_id)) or is_admin());
create policy subir on public.establishment_photos for insert with check (
  puede_subir_foto(establishment_id::text) and split_part(path, '/', 1) = establishment_id::text);
create policy ordenar on public.establishment_photos for update using (is_member(est_org(establishment_id)))
  with check (is_member(est_org(establishment_id)));
create policy borrar on public.establishment_photos for delete using (is_member(est_org(establishment_id)) or is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "anda fotos subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.puede_subir_foto((storage.foldername(name))[1]));
create policy "anda fotos borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         and public.is_member(public.est_org(((storage.foldername(name))[1])::uuid)));

-- ---------------------------------------------------------------------
-- Opiniones verificadas: solo de huéspedes con estadía terminada; el alojamiento responde
-- ---------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  reservation_id uuid not null unique references public.reservations(id) on delete cascade,
  traveler_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 60),
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1500),
  response text check (char_length(response) <= 1500),
  responded_at timestamptz,
  status text not null default 'publicada' check (status in ('publicada','oculta')),
  created_at timestamptz not null default now()
);
create index on public.reviews (establishment_id, created_at desc);
alter table public.reviews enable row level security;
create policy publicas on public.reviews for select using (status = 'publicada');
create policy equipo on public.reviews for select using (is_member(est_org(establishment_id)) or is_admin());
create policy admin on public.reviews for update using (is_admin()) with check (is_admin());

create or replace function public.dejar_opinion(p_code text, p_rating int, p_comment text) returns void
language plpgsql security definer set search_path = public as $$
declare r reservations; v_nombre text;
begin
  select * into r from reservations where code = p_code and traveler_id = auth.uid();
  if not found then raise exception 'No encontramos esa reserva en tu cuenta.' using errcode = 'P0001'; end if;
  if not (r.status = 'finalizada' or (r.status in ('confirmada','parcialmente_pagada','pagada','check_in')
          and r.check_out <= (now() at time zone 'America/Argentina/Buenos_Aires')::date)) then
    raise exception 'Podés opinar cuando termine tu estadía.' using errcode = 'P0001'; end if;
  if p_rating not between 1 and 5 then raise exception 'Elegí de 1 a 5 estrellas.' using errcode = 'P0001'; end if;
  if exists (select 1 from reviews where reservation_id = r.id) then
    raise exception 'Ya dejaste tu opinión sobre esta estadía.' using errcode = 'P0001'; end if;
  select coalesce(nullif(split_part(trim(full_name), ' ', 1), ''), 'Huésped') into v_nombre from profiles where id = auth.uid();
  insert into reviews (establishment_id, reservation_id, traveler_id, author_name, rating, comment)
  values (r.establishment_id, r.id, auth.uid(), left(coalesce(v_nombre, 'Huésped'), 60), p_rating, nullif(left(trim(p_comment), 1500), ''));
end $$;

create or replace function public.responder_opinion(p_id uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  select est_org(establishment_id) into v_org from reviews where id = p_id;
  if v_org is null or not is_member(v_org) then raise exception 'No tenés permiso para responder esta opinión.' using errcode = 'P0001'; end if;
  if not org_has_feature(v_org, 'responder_resenas') then
    raise exception 'Responder opiniones está incluido desde el plan Reservá.' using errcode = 'P0001'; end if;
  update reviews set response = nullif(left(trim(p_texto), 1500), ''), responded_at = now() where id = p_id;
end $$;

-- ---------------------------------------------------------------------
-- Reclamos de perfiles informativos
-- ---------------------------------------------------------------------
create table public.property_claims (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('propietario','administrador','gerente','otro')),
  phone text not null check (phone ~ '^[0-9+ ()-]{6,25}$'),
  message text check (char_length(message) <= 1000),
  status text not null default 'pendiente' check (status in ('pendiente','aprobado','rechazado')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index on public.property_claims (establishment_id, user_id) where status = 'pendiente';
alter table public.property_claims enable row level security;
create policy propios on public.property_claims for select using (user_id = auth.uid() or is_admin());
create policy reclamar on public.property_claims for insert with check (
  user_id = auth.uid() and exists (select 1 from establishments e where e.id = establishment_id and not e.claimed));
create policy admin on public.property_claims for update using (is_admin()) with check (is_admin());

-- El admin aprueba: el alojamiento pasa a la cuenta de quien lo reclamó, con plan gratis
create or replace function public.aprobar_reclamo(p_claim uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c property_claims; v_org uuid; v_nombre text;
begin
  if not is_admin() then raise exception 'Solo la administración de ANDÁ puede aprobar reclamos.' using errcode = 'P0001'; end if;
  select * into c from property_claims where id = p_claim and status = 'pendiente';
  if not found then raise exception 'El reclamo no existe o ya fue resuelto.' using errcode = 'P0001'; end if;
  select org_id into v_org from organization_members where user_id = c.user_id order by created_at limit 1;
  if v_org is null then
    select name into v_nombre from establishments where id = c.establishment_id;
    insert into organizations (name) values (v_nombre) returning id into v_org;
    insert into organization_members (org_id, user_id, role) values (v_org, c.user_id, 'owner');
    insert into subscriptions (org_id, plan_code, status) values (v_org, 'aparece', 'activa');
    update profiles set account_type = 'alojamiento' where id = c.user_id;
  end if;
  update establishments set org_id = v_org, claimed = true, source = coalesce(source, '') || ' · reclamado' where id = c.establishment_id;
  update property_claims set status = 'aprobado', resolved_at = now() where id = p_claim;
  update property_claims set status = 'rechazado', resolved_at = now() where establishment_id = c.establishment_id and status = 'pendiente';
  return (select slug from establishments where id = c.establishment_id);
end $$;

-- ---------------------------------------------------------------------
-- Funciones públicas actualizadas (fotos, opiniones, perfiles informativos)
-- ---------------------------------------------------------------------
drop function public.buscar_alojamientos(smallint, text, text, int, int, int);
create function public.buscar_alojamientos(
  p_provincia smallint default null, p_ciudad text default null, p_tipo text default null,
  p_huespedes int default null, p_limite int default 24, p_desde int default 0)
returns table (slug text, name text, type_name text, province text, city text, resumen text,
               cover_url text, foto text, desde_ars numeric, whatsapp boolean, reserva_online boolean,
               destacado boolean, informativo boolean, puntaje numeric, opiniones int)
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
         (select count(*)::int from reviews v where v.establishment_id = e.id and v.status = 'publicada')
  from establishments e
  left join establishment_types t on t.code = e.type_code
  left join provinces p on p.id = e.province_id
  where e.status = 'publicado' and e.deleted_at is null
    and (p_provincia is null or e.province_id = p_provincia)
    and (p_ciudad is null or extensions.unaccent(lower(e.city)) like '%' || extensions.unaccent(lower(p_ciudad)) || '%')
    and (p_tipo is null or e.type_code = p_tipo)
    and (p_huespedes is null or exists (select 1 from rooms r where r.establishment_id = e.id and r.active and r.capacity >= p_huespedes)
         or not exists (select 1 from rooms r where r.establishment_id = e.id))
  order by org_has_feature(e.org_id, 'destacado') desc, e.claimed desc, e.updated_at desc
  limit least(greatest(p_limite, 1), 48) offset greatest(p_desde, 0)
$$;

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
    'puntaje', (select round(avg(v.rating)::numeric, 1) from reviews v where v.establishment_id = e.id and v.status = 'publicada'),
    'opiniones', (select count(*) from reviews v where v.establishment_id = e.id and v.status = 'publicada'),
    'photos', coalesce((select jsonb_agg(f.path order by f.sort, f.created_at) from establishment_photos f where f.establishment_id = e.id), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('author', v.author_name, 'rating', v.rating, 'comment', v.comment,
                 'response', v.response, 'date', v.created_at::date) order by v.created_at desc)
               from (select * from reviews where establishment_id = e.id and status = 'publicada' order by created_at desc limit 30) v), '[]'::jsonb),
    'rooms', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'capacity', r.capacity,
                 'beds', r.beds, 'description', r.description, 'price', r.base_price_ars) order by r.base_price_ars nulls last, r.name)
               from rooms r where r.establishment_id = e.id and r.active), '[]'::jsonb)
  ) into v;
  return v;
end $$;

grant execute on function public.buscar_alojamientos, public.ficha_publica to anon, authenticated;
grant execute on function public.dejar_opinion, public.responder_opinion, public.puede_subir_foto to authenticated;
