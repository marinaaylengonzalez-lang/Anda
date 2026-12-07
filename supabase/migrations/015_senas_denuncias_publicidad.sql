-- RentalMundo · Migración 015 · Señas con Mercado Pago, denuncias y consentimiento de publicidad Pro · v1.0
-- El dinero de la seña va directo a la cuenta de Mercado Pago del alojamiento: RentalMundo no cobra ni retiene nada.

-- ---------- Planes ----------
update public.subscription_plans
  set features = (select array_agg(distinct x) from unnest(features || '{cobro_mp}'::text[]) x)
  where code in ('gestiona', 'pro');

-- ---------- Clave del servidor (la misma CRON_SECRET guardada en app_settings.cron_clave) ----------
create or replace function public.clave_ok(p_clave text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_clave is not null and char_length(p_clave) >= 24 and p_clave = (select value from app_settings where key = 'cron_clave')
$$;
revoke execute on function public.clave_ok from public, anon, authenticated;

-- ---------- Cuentas de Mercado Pago conectadas (una por organización) ----------
-- Los tokens se guardan cifrados por el servidor; la base nunca los ve en claro.
create table if not exists public.mp_cuentas (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  mp_user_id bigint not null,
  titular text not null check (char_length(titular) between 2 and 120),
  token_cifrado text not null,
  refresh_cifrado text not null,
  vence timestamptz not null,
  sena_pct int not null default 30 check (sena_pct between 10 and 100),
  conectada_at timestamptz not null default now()
);
alter table public.mp_cuentas enable row level security;   -- sin reglas: solo la leen las funciones de abajo
revoke all on public.mp_cuentas from anon, authenticated;

alter table public.reservation_payments add column if not exists mp_payment_id text unique;
alter table public.establishments add column if not exists suspension_motivo text;
alter table public.organizations add column if not exists publicidad_aceptada_at timestamptz;

-- Lo que el equipo del alojamiento ve de su cuenta conectada (sin tokens)
create or replace function public.mp_mi_cuenta(p_org uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_member(p_org) then
    (select jsonb_build_object('titular', titular, 'sena_pct', sena_pct, 'conectada_at', conectada_at) from mp_cuentas where org_id = p_org) end
$$;

create or replace function public.mp_guardar_cuenta(p_clave text, p_org uuid, p_mp_user bigint, p_titular text,
  p_token text, p_refresh text, p_vence timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  if not is_member(p_org) or not org_has_feature(p_org, 'cobro_mp') then
    raise exception 'Tu plan no incluye cobrar señas con Mercado Pago.' using errcode = '42501';
  end if;
  insert into mp_cuentas (org_id, mp_user_id, titular, token_cifrado, refresh_cifrado, vence)
  values (p_org, p_mp_user, left(trim(p_titular), 120), p_token, p_refresh, p_vence)
  on conflict (org_id) do update set mp_user_id = excluded.mp_user_id, titular = excluded.titular,
    token_cifrado = excluded.token_cifrado, refresh_cifrado = excluded.refresh_cifrado, vence = excluded.vence, conectada_at = now();
end $$;

create or replace function public.mp_desconectar(p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  delete from mp_cuentas where org_id = p_org;
end $$;

create or replace function public.mp_config(p_org uuid, p_pct int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  if p_pct is null or p_pct not between 10 and 100 then raise exception 'La seña va del 10%% al 100%%.' using errcode = 'P0001'; end if;
  update mp_cuentas set sena_pct = p_pct where org_id = p_org;
end $$;

create or replace function public.mp_actualizar_token(p_clave text, p_org uuid, p_token text, p_refresh text, p_vence timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  update mp_cuentas set token_cifrado = p_token, refresh_cifrado = p_refresh, vence = p_vence where org_id = p_org;
end $$;

-- Datos para cobrar la seña de una reserva (el viajero se identifica con código + email)
create or replace function public.mp_pago_reserva(p_clave text, p_code text, p_email text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  return (
    select jsonb_build_object('id', r.id, 'code', r.code, 'org', e.org_id, 'alojamiento', e.name, 'slug', e.slug,
      'titular', c.titular, 'monto', round(r.total_ars * c.sena_pct / 100.0), 'email', g.email,
      'token', c.token_cifrado, 'refresh', c.refresh_cifrado, 'vence', c.vence)
    from reservations r join guests g on g.id = r.guest_id join establishments e on e.id = r.establishment_id
    join mp_cuentas c on c.org_id = e.org_id
    where r.code = upper(trim(p_code)) and lower(g.email) = lower(trim(p_email)) and r.status = 'sena_pendiente'
      and r.total_ars > 0 and e.status = 'publicado' and e.deleted_at is null and org_has_feature(e.org_id, 'cobro_mp'));
end $$;

-- Datos para verificar un aviso de pago de Mercado Pago
create or replace function public.mp_reserva_aviso(p_clave text, p_res uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  return (
    select jsonb_build_object('org', e.org_id, 'status', r.status, 'monto', round(r.total_ars * c.sena_pct / 100.0),
      'token', c.token_cifrado, 'refresh', c.refresh_cifrado, 'vence', c.vence)
    from reservations r join establishments e on e.id = r.establishment_id join mp_cuentas c on c.org_id = e.org_id
    where r.id = p_res);
end $$;

-- Registra la seña aprobada (una sola vez por operación) y actualiza el estado de la reserva
create or replace function public.mp_registrar_sena(p_clave text, p_res uuid, p_pago text, p_monto numeric) returns text
language plpgsql security definer set search_path = public as $$
declare v_total numeric; v_status text; v_cobrado numeric; v_nuevo text;
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  if p_pago !~ '^[0-9]{1,30}$' or p_monto is null or p_monto <= 0 then raise exception 'Pago inválido.' using errcode = 'P0001'; end if;
  insert into reservation_payments (reservation_id, amount_ars, kind, method, paid_on, notes, mp_payment_id)
  values (p_res, p_monto, 'sena', 'mercadopago', (now() at time zone 'America/Argentina/Buenos_Aires')::date,
          'Seña pagada online por Mercado Pago · operación ' || p_pago, p_pago)
  on conflict (mp_payment_id) do nothing;
  if not found then return 'repetido'; end if;
  select total_ars, status into v_total, v_status from reservations where id = p_res;
  select coalesce(sum(amount_ars), 0) into v_cobrado from reservation_payments where reservation_id = p_res;
  v_nuevo := case when v_cobrado >= v_total then 'pagada' else 'parcialmente_pagada' end;
  if v_status in ('pendiente', 'sena_pendiente', 'confirmada', 'parcialmente_pagada') then
    update reservations set status = v_nuevo where id = p_res;
  end if;
  return v_nuevo;
end $$;

-- A quién se le paga: visible en la ficha pública y en "Seguí tu reserva"
create or replace function public.cobro_mp_publico(p_est uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('titular', c.titular, 'sena_pct', c.sena_pct)
  from establishments e join mp_cuentas c on c.org_id = e.org_id
  where e.id = p_est and e.status = 'publicado' and org_has_feature(e.org_id, 'cobro_mp')
$$;

create or replace function public.consultar_reserva(p_code text, p_email text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', r.code, 'status', r.status, 'check_in', r.check_in, 'check_out', r.check_out,
           'adults', r.adults, 'children', r.children, 'total', r.total_ars, 'room', rm.type_name,
           'limpieza', r.cleaning_ars, 'iva', r.vat_ars, 'iva_modo', r.vat_mode,
           'alojamiento', e.name, 'slug', e.slug, 'whatsapp', case when org_has_feature(e.org_id, 'whatsapp') then e.whatsapp end,
           'titular', case when org_has_feature(e.org_id, 'cobro_mp') then c.titular end,
           'sena', case when r.status = 'sena_pendiente' and r.total_ars > 0 and e.status = 'publicado' and org_has_feature(e.org_id, 'cobro_mp')
                        then round(r.total_ars * c.sena_pct / 100.0) end)
  from reservations r join guests g on g.id = r.guest_id join establishments e on e.id = r.establishment_id join rooms rm on rm.id = r.room_id
  left join mp_cuentas c on c.org_id = e.org_id
  where r.code = upper(trim(p_code)) and lower(g.email) = lower(trim(p_email))
$$;

revoke execute on function public.mp_mi_cuenta, public.mp_guardar_cuenta, public.mp_desconectar, public.mp_config,
  public.mp_actualizar_token, public.mp_pago_reserva, public.mp_reserva_aviso, public.mp_registrar_sena, public.cobro_mp_publico from public;
grant execute on function public.mp_mi_cuenta, public.mp_guardar_cuenta, public.mp_desconectar, public.mp_config to authenticated;
grant execute on function public.mp_actualizar_token, public.mp_pago_reserva, public.mp_reserva_aviso, public.mp_registrar_sena,
  public.cobro_mp_publico to anon, authenticated;
grant execute on function public.consultar_reserva to anon, authenticated;

-- ---------- Suspensión automática: el trigger deja pasar al sistema (reglas de denuncias) ----------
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
    if (new.status = 'suspendido' or old.status = 'suspendido') and new.status <> old.status and not is_admin()
       and coalesce(current_setting('rm.sistema', true), '') <> 'si' then
      raise exception 'Solo la administración de RentalMundo puede suspender o reactivar un alojamiento.' using errcode = 'P0001';
    end if;
  end if;
  if new.status = 'publicado' and (new.type_code is null or new.province_id is null or coalesce(new.city, '') = ''
     or char_length(coalesce(new.description, '')) < 40) then
    raise exception 'Para publicar completá tipo, provincia, ciudad y una descripción de al menos 40 caracteres.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ---------- Denuncias ----------
create table if not exists public.denuncias (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  reporter_email text check (char_length(reporter_email) <= 160),
  reservation_code text check (reservation_code ~ '^[A-F0-9]{8}$'),
  motivo text not null check (motivo in ('cobro_sin_servicio','alojamiento_falso','no_respeta_reserva','no_devuelve_sena','no_coincide','trato','otro')),
  grave boolean generated always as (motivo in ('cobro_sin_servicio','alojamiento_falso','trato')) stored,
  detalle text not null check (char_length(detalle) between 20 and 2000),
  descargo text check (char_length(descargo) <= 2000),
  estado text not null default 'abierta' check (estado in ('abierta','resuelta','confirmada','descartada')),
  nota_admin text check (char_length(nota_admin) <= 1000),
  created_at timestamptz not null default now(),
  cerrada_at timestamptz
);
create index if not exists denuncias_est on public.denuncias (establishment_id, estado);
alter table public.denuncias enable row level security;
drop policy if exists ver on public.denuncias;
create policy ver on public.denuncias for select using (
  reporter_id = auth.uid() or is_member(est_org(establishment_id)) or is_admin());
revoke all on public.denuncias from anon, authenticated;
grant select on public.denuncias to authenticated;

-- Crear: con cuenta, o sin cuenta con el código y el email de una reserva en ese alojamiento
create or replace function public.crear_denuncia(p_slug text, p_motivo text, p_detalle text, p_codigo text, p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_est uuid; v_uid uuid := auth.uid(); v_email text := nullif(lower(trim(coalesce(p_email, ''))), ''); v_cod text := nullif(upper(trim(coalesce(p_codigo, ''))), ''); v_id uuid;
begin
  select id into v_est from establishments where slug = p_slug and deleted_at is null and claimed;
  if v_est is null then raise exception 'No encontramos ese alojamiento.' using errcode = 'P0001'; end if;
  if v_cod is not null and v_cod !~ '^[A-F0-9]{8}$' then raise exception 'El código de reserva tiene 8 letras y números.' using errcode = 'P0001'; end if;
  if v_uid is null then
    if v_cod is null or v_email is null or not exists (
      select 1 from reservations r join guests g on g.id = r.guest_id
      where r.establishment_id = v_est and r.code = v_cod and lower(g.email) = v_email) then
      raise exception 'Sin cuenta, necesitás el código y el email de una reserva en este alojamiento.' using errcode = 'P0001';
    end if;
  elsif v_cod is not null and not exists (select 1 from reservations where establishment_id = v_est and code = v_cod) then
    raise exception 'Ese código de reserva no es de este alojamiento.' using errcode = 'P0001';
  end if;
  if exists (select 1 from denuncias where establishment_id = v_est and estado = 'abierta'
             and (reporter_id = v_uid or (v_uid is null and reporter_email = v_email))) then
    raise exception 'Ya tenés una denuncia abierta sobre este alojamiento. La estamos revisando.' using errcode = 'P0001';
  end if;
  if (select count(*) from denuncias where created_at > now() - interval '1 day'
      and (reporter_id = v_uid or (v_uid is null and reporter_email = v_email))) >= 3
     or (select count(*) from denuncias where establishment_id = v_est and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Recibimos muchas denuncias en poco tiempo. Probá de nuevo mañana.' using errcode = 'P0001';
  end if;
  insert into denuncias (establishment_id, reporter_id, reporter_email, reservation_code, motivo, detalle)
  values (v_est, v_uid, case when v_uid is null then v_email end, v_cod, p_motivo, trim(p_detalle))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.responder_denuncia(p_id uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(coalesce(p_texto, ''))) not between 10 and 2000 then raise exception 'Escribí tu respuesta (10 a 2000 caracteres).' using errcode = 'P0001'; end if;
  update denuncias set descargo = trim(p_texto)
  where id = p_id and estado = 'abierta' and is_member(est_org(establishment_id));
  if not found then raise exception 'Esa denuncia ya no se puede responder.' using errcode = 'P0001'; end if;
end $$;

-- Quien denunció puede marcarla como resuelta (se arregló con el alojamiento)
create or replace function public.cerrar_mi_denuncia(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update denuncias set estado = 'resuelta', cerrada_at = now()
  where id = p_id and estado = 'abierta' and reporter_id = auth.uid();
  if not found then raise exception 'No encontramos esa denuncia abierta.' using errcode = 'P0001'; end if;
end $$;

-- Reglas internas (no se publican tal cual): una grave confirmada, o tres entre confirmadas y abiertas
-- sin resolver por más de 15 días, suspenden el alojamiento.
create or replace function public.aplicar_reglas_denuncias(p_est uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_graves int; v_total int;
begin
  select count(*) filter (where estado = 'confirmada' and grave),
         count(*) filter (where estado = 'confirmada' or (estado = 'abierta' and created_at < now() - interval '15 days'))
    into v_graves, v_total from denuncias where establishment_id = p_est;
  if v_graves >= 1 or v_total >= 3 then
    perform set_config('rm.sistema', 'si', true);
    update establishments set status = 'suspendido', suspension_motivo = 'denuncias' where id = p_est and status <> 'suspendido';
    perform set_config('rm.sistema', '', true);
    return true;
  end if;
  return false;
end $$;
revoke execute on function public.aplicar_reglas_denuncias from public, anon, authenticated;

create or replace function public.revisar_denuncias(p_clave text) returns int
language plpgsql security definer set search_path = public as $$
declare v_est uuid; v_n int := 0;
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  for v_est in select distinct establishment_id from denuncias where estado = 'abierta' and created_at < now() - interval '15 days' loop
    if aplicar_reglas_denuncias(v_est) then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end $$;

create or replace function public.admin_denuncias(p_estado text default 'abierta')
returns table (id uuid, created_at timestamptz, estado text, motivo text, grave boolean, detalle text, descargo text, nota_admin text,
               reservation_code text, contacto text, alojamiento text, slug text, est_status text, confirmadas bigint, abiertas bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exigir_admin();
  return query
  select d.id, d.created_at, d.estado, d.motivo, d.grave, d.detalle, d.descargo, d.nota_admin, d.reservation_code,
         coalesce(u.email::text, d.reporter_email), e.name, e.slug, e.status,
         (select count(*) from denuncias x where x.establishment_id = d.establishment_id and x.estado = 'confirmada'),
         (select count(*) from denuncias x where x.establishment_id = d.establishment_id and x.estado = 'abierta')
  from denuncias d join establishments e on e.id = d.establishment_id left join auth.users u on u.id = d.reporter_id
  where p_estado = 'todas' or d.estado = p_estado
  order by d.grave desc, d.created_at;
end $$;

create or replace function public.admin_resolver_denuncia(p_id uuid, p_estado text, p_nota text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_est uuid;
begin
  perform exigir_admin();
  if p_estado not in ('resuelta','confirmada','descartada') then raise exception 'Estado inválido.' using errcode = 'P0001'; end if;
  update denuncias set estado = p_estado, nota_admin = nullif(left(trim(coalesce(p_nota, '')), 1000), ''), cerrada_at = now()
  where id = p_id returning establishment_id into v_est;
  if v_est is null then raise exception 'No encontramos esa denuncia.' using errcode = 'P0001'; end if;
  return aplicar_reglas_denuncias(v_est);
end $$;

-- Reactivar desde la administración limpia el motivo de suspensión
create or replace function public.admin_estado_alojamiento(p_est uuid, p_estado text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform exigir_admin();
  if p_estado not in ('publicado','borrador','suspendido') then raise exception 'Estado inválido.' using errcode = 'P0001'; end if;
  update establishments set status = p_estado,
    suspension_motivo = case when p_estado = 'suspendido' then coalesce(suspension_motivo, 'administracion') end
  where id = p_est;
end $$;

revoke execute on function public.crear_denuncia, public.responder_denuncia, public.cerrar_mi_denuncia, public.revisar_denuncias,
  public.admin_denuncias, public.admin_resolver_denuncia, public.admin_estado_alojamiento from public;
grant execute on function public.crear_denuncia, public.revisar_denuncias to anon, authenticated;
grant execute on function public.responder_denuncia, public.cerrar_mi_denuncia, public.admin_denuncias,
  public.admin_resolver_denuncia, public.admin_estado_alojamiento to authenticated;

-- ---------- Plan Pro: autorización para usar el material en publicidad ----------
create or replace function public.aceptar_publicidad(p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  update organizations set publicidad_aceptada_at = coalesce(publicidad_aceptada_at, now()) where id = p_org;
end $$;
revoke execute on function public.aceptar_publicidad from public, anon;
grant execute on function public.aceptar_publicidad to authenticated;

drop function if exists public.admin_publicidad();
create function public.admin_publicidad()
returns table (id uuid, name text, slug text, city text, province text, whatsapp text, plan text,
               fotos text[], videos text[], descuento numeric, autorizo timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exigir_admin();
  return query
  select e.id, e.name, e.slug, e.city, pv.name, e.whatsapp, (effective_plan(e.org_id)).name,
         coalesce((select array_agg(f.path order by f.sort, f.created_at) from establishment_photos f where f.establishment_id = e.id), '{}'),
         coalesce((select array_agg(v.path order by v.sort, v.created_at) from establishment_videos v where v.establishment_id = e.id), '{}'),
         descuento_socio(e.id), o.publicidad_aceptada_at
  from establishments e join organizations o on o.id = e.org_id left join provinces pv on pv.id = e.province_id
  where e.status = 'publicado' and e.deleted_at is null and e.claimed and org_has_feature(e.org_id, 'publicidad_redes')
  order by o.publicidad_aceptada_at is null, e.name;
end $$;
revoke execute on function public.admin_publicidad from public, anon;
grant execute on function public.admin_publicidad to authenticated;
