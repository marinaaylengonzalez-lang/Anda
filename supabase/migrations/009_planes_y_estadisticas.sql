-- ANDÁ · Migración 009 · Planes diferenciados, escalera de visibilidad, estadísticas y huéspedes · v1.0

-- ---------------------------------------------------------------------
-- 1. Planes: cada nivel suma visibilidad y herramientas concretas
-- ---------------------------------------------------------------------
alter table public.subscription_plans add column if not exists rank smallint not null default 0;

update public.subscription_plans set rank = 0, max_photos = 5, max_videos = 0, max_users = 1, tagline = 'Que te encuentren',
  features = '{fotos}' where code = 'aparece';
update public.subscription_plans set rank = 1, max_photos = 20, max_videos = 0, max_users = 1, tagline = 'Que te escriban',
  features = '{fotos,whatsapp,contacto,verificado,estadisticas_basicas}' where code = 'conecta';
update public.subscription_plans set rank = 2, max_photos = 40, max_videos = 0, max_users = 2, tagline = 'Que te reserven',
  features = '{fotos,whatsapp,contacto,verificado,estadisticas_basicas,reservas,reservas_online,responder_resenas,tarifas,canales,estadisticas_reservas}' where code = 'reserva';
update public.subscription_plans set rank = 3, max_photos = 80, max_videos = 0, max_users = 5, tagline = 'Que te elijan primero',
  features = '{fotos,whatsapp,contacto,verificado,estadisticas_basicas,reservas,reservas_online,responder_resenas,tarifas,canales,estadisticas_reservas,destacado,crm,reportes_ocupacion,mensajes}' where code = 'gestiona';
update public.subscription_plans set rank = 4, max_photos = null, max_videos = 0, max_users = null, tagline = 'Varios alojamientos, un solo panel',
  features = '{fotos,whatsapp,contacto,verificado,estadisticas_basicas,reservas,reservas_online,responder_resenas,tarifas,canales,estadisticas_reservas,destacado,crm,reportes_ocupacion,mensajes,multi,vitrina,soporte_prioritario}' where code = 'pro';

create or replace function public.plan_rank(p_org uuid) returns smallint
language sql stable security definer set search_path = public as $$
  select coalesce((effective_plan(p_org)).rank, 0)::smallint
$$;

-- ---------------------------------------------------------------------
-- 2. Buscador: más plan = más arriba; ofrecer el descuento ANDÁ suma un escalón
-- ---------------------------------------------------------------------
drop function public.buscar_alojamientos(smallint, text, text, int, int, int);
create function public.buscar_alojamientos(
  p_provincia smallint default null, p_ciudad text default null, p_tipo text default null,
  p_huespedes int default null, p_limite int default 24, p_desde int default 0)
returns table (slug text, name text, type_name text, province text, city text, resumen text,
               cover_url text, foto text, desde_ars numeric, whatsapp boolean, reserva_online boolean,
               destacado boolean, informativo boolean, puntaje numeric, opiniones int, descuento_socio numeric, verificado boolean)
language sql stable security definer set search_path = public as $$
  select x.slug, x.name, x.type_name, x.province, x.city, x.resumen, x.cover_url, x.foto, x.desde_ars, x.whatsapp,
         x.reserva_online, x.destacado, x.informativo, x.puntaje, x.opiniones, x.descuento_socio, x.verificado
  from (
    select e.slug, e.name, t.name as type_name, p.name as province, e.city, left(e.description, 180) as resumen, e.cover_url,
           (select f.path from establishment_photos f where f.establishment_id = e.id order by f.sort, f.created_at limit 1) as foto,
           (select min(r.base_price_ars) from rooms r where r.establishment_id = e.id and r.active
              and (p_huespedes is null or r.capacity >= p_huespedes)) as desde_ars,
           org_has_feature(e.org_id, 'whatsapp') and e.whatsapp is not null as whatsapp,
           org_has_feature(e.org_id, 'reservas_online') as reserva_online,
           org_has_feature(e.org_id, 'destacado') as destacado,
           not e.claimed as informativo,
           (select round(avg(v.rating)::numeric, 1) from reviews v where v.establishment_id = e.id and v.status = 'publicada') as puntaje,
           (select count(*)::int from reviews v where v.establishment_id = e.id and v.status = 'publicada') as opiniones,
           descuento_socio(e.id) as descuento_socio,
           e.claimed and org_has_feature(e.org_id, 'verificado') as verificado,
           plan_rank(e.org_id) as rango, e.claimed, e.updated_at
    from establishments e
    left join establishment_types t on t.code = e.type_code
    left join provinces p on p.id = e.province_id
    where e.status = 'publicado' and e.deleted_at is null
      and (p_provincia is null or e.province_id = p_provincia)
      and (p_ciudad is null or extensions.unaccent(lower(e.city)) like '%' || extensions.unaccent(lower(p_ciudad)) || '%')
      and (p_tipo is null or e.type_code = p_tipo)
      and (p_huespedes is null or exists (select 1 from rooms r where r.establishment_id = e.id and r.active and r.capacity >= p_huespedes)
           or not exists (select 1 from rooms r where r.establishment_id = e.id))
  ) x
  order by x.rango + case when x.descuento_socio > 0 then 1 else 0 end desc, x.claimed desc, x.puntaje desc nulls last, x.updated_at desc
  limit least(greatest(p_limite, 1), 48) offset greatest(p_desde, 0)
$$;
grant execute on function public.buscar_alojamientos to anon, authenticated;
grant execute on function public.plan_rank to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Estadísticas de la ficha: visitas, clics a WhatsApp y a la web (contadores por día)
-- ---------------------------------------------------------------------
create table if not exists public.establishment_stats (
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  day date not null,
  vistas int not null default 0,
  whatsapp int not null default 0,
  web int not null default 0,
  primary key (establishment_id, day)
);
alter table public.establishment_stats enable row level security;
create policy ver on public.establishment_stats for select
  using (exists (select 1 from establishments e where e.id = establishment_id and is_member(e.org_id)) or is_admin());
grant select on public.establishment_stats to authenticated;

create or replace function public.contar_evento(p_slug text, p_tipo text) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if p_tipo not in ('vista','whatsapp','web') then return; end if;
  select id into v from establishments where slug = p_slug and status = 'publicado' and deleted_at is null and claimed;
  if v is null then return; end if;
  insert into establishment_stats (establishment_id, day, vistas, whatsapp, web)
  values (v, (now() at time zone 'America/Argentina/Buenos_Aires')::date,
          (p_tipo = 'vista')::int, (p_tipo = 'whatsapp')::int, (p_tipo = 'web')::int)
  on conflict (establishment_id, day) do update set
    vistas = establishment_stats.vistas + excluded.vistas,
    whatsapp = establishment_stats.whatsapp + excluded.whatsapp,
    web = establishment_stats.web + excluded.web;
end $$;
grant execute on function public.contar_evento to anon, authenticated;

-- Panel de estadísticas: cada bloque según lo que incluye el plan
create or replace function public.estadisticas_alojamiento(p_est uuid, p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare e establishments; v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
        v_dias int := least(greatest(coalesce(p_dias, 30), 7), 365); v_desde date; v_res jsonb := '{}'::jsonb;
        v_unidades int; v_tomadas text[] := '{sena_pendiente,confirmada,parcialmente_pagada,pagada,check_in,finalizada}';
begin
  select * into e from establishments where id = p_est and deleted_at is null;
  if not found or not (is_member(e.org_id) or is_admin()) then
    raise exception 'No tenés acceso a este alojamiento.' using errcode = '42501'; end if;
  v_desde := v_hoy - v_dias;

  if org_has_feature(e.org_id, 'estadisticas_basicas') then
    v_res := v_res || jsonb_build_object('visitas', jsonb_build_object(
      'vistas', (select coalesce(sum(vistas), 0) from establishment_stats where establishment_id = e.id and day > v_desde),
      'whatsapp', (select coalesce(sum(whatsapp), 0) from establishment_stats where establishment_id = e.id and day > v_desde),
      'web', (select coalesce(sum(web), 0) from establishment_stats where establishment_id = e.id and day > v_desde),
      'vistas_antes', (select coalesce(sum(vistas), 0) from establishment_stats where establishment_id = e.id and day > v_desde - v_dias and day <= v_desde),
      'whatsapp_antes', (select coalesce(sum(whatsapp), 0) from establishment_stats where establishment_id = e.id and day > v_desde - v_dias and day <= v_desde),
      'serie', coalesce((select jsonb_agg(jsonb_build_object('dia', day, 'vistas', vistas, 'whatsapp', whatsapp) order by day)
                         from establishment_stats where establishment_id = e.id and day > v_desde), '[]'::jsonb),
      'posicion', (select count(*) + 1 from establishments o
                   where o.status = 'publicado' and o.deleted_at is null and o.id <> e.id and o.city = e.city
                     and plan_rank(o.org_id) + case when descuento_socio(o.id) > 0 then 1 else 0 end
                       > plan_rank(e.org_id) + case when descuento_socio(e.id) > 0 then 1 else 0 end),
      'en_ciudad', (select count(*) from establishments o where o.status = 'publicado' and o.deleted_at is null and o.city = e.city)));
  end if;

  if org_has_feature(e.org_id, 'estadisticas_reservas') then
    v_res := v_res || jsonb_build_object('reservas', (
      select jsonb_build_object(
        'solicitudes', count(*) filter (where source = 'anda'),
        'confirmadas_online', count(*) filter (where source = 'anda' and status = any(v_tomadas)),
        'total', count(*) filter (where status = any(v_tomadas)),
        'canceladas', count(*) filter (where status = 'cancelada'),
        'con_descuento_anda', count(*) filter (where member_discount_pct > 0 and status = any(v_tomadas)))
      from reservations where establishment_id = e.id and created_at::date > v_desde));
  end if;

  if org_has_feature(e.org_id, 'reportes_ocupacion') then
    select count(*) into v_unidades from rooms where establishment_id = e.id and active;
    v_res := v_res || jsonb_build_object('ocupacion', (
      with r as (
        select x.*, rm.type_name,
               greatest(least(x.check_out, v_hoy) - greatest(x.check_in, v_desde), 0) as n_periodo,
               greatest(least(x.check_out, v_hoy + 30) - greatest(x.check_in, v_hoy), 0) as n_futuro,
               greatest(x.check_out - x.check_in, 1) as n_total
        from reservations x join rooms rm on rm.id = x.room_id
        where x.establishment_id = e.id and x.status = any(v_tomadas)
          and x.check_in < v_hoy + 30 and x.check_out > v_desde)
      select jsonb_build_object(
        'unidades', v_unidades,
        'noches', coalesce(sum(n_periodo), 0),
        'ocupacion', case when v_unidades > 0 then round(100.0 * coalesce(sum(n_periodo), 0) / (v_unidades * v_dias)) end,
        'proximos_30', case when v_unidades > 0 then round(100.0 * coalesce(sum(n_futuro), 0) / (v_unidades * 30)) end,
        'ingresos', round(coalesce(sum(coalesce(total_ars, 0) * n_periodo / n_total), 0)),
        'tarifa_promedio', case when sum(n_periodo) > 0 then round(sum(coalesce(total_ars, 0) * n_periodo / n_total) / sum(n_periodo)) end,
        'estadia_promedio', round(avg(n_total) filter (where n_periodo > 0), 1),
        'anticipacion', round(avg(check_in - created_at::date) filter (where n_periodo > 0)),
        'por_tipo', coalesce((select jsonb_agg(jsonb_build_object('tipo', type_name, 'noches', n, 'ingresos', i) order by i desc)
                              from (select type_name, sum(n_periodo) n, round(sum(coalesce(total_ars, 0) * n_periodo / n_total)) i
                                    from r where n_periodo > 0 group by type_name) t), '[]'::jsonb),
        'por_origen', coalesce((select jsonb_agg(jsonb_build_object('origen', source, 'reservas', c, 'ingresos', i) order by i desc)
                                from (select source, count(*) c, round(sum(coalesce(total_ars, 0) * n_periodo / n_total)) i
                                      from r where n_periodo > 0 group by source) t), '[]'::jsonb))
      from r));
  end if;
  return v_res || jsonb_build_object('dias', v_dias);
end $$;
grant execute on function public.estadisticas_alojamiento to authenticated;

-- ---------------------------------------------------------------------
-- 4. Ficha de huéspedes: cada persona una sola vez, con todas sus estadías
-- ---------------------------------------------------------------------
create or replace function public.mis_huespedes(p_est uuid, p_buscar text default null)
returns table (nombre text, email text, telefono text, estadias int, noches int, total numeric,
               ultima date, proxima date, vuelve boolean)
language plpgsql stable security definer set search_path = public as $$
declare e establishments;
begin
  select * into e from establishments where id = p_est and deleted_at is null;
  if not found or not (is_member(e.org_id) or is_admin()) then
    raise exception 'No tenés acceso a este alojamiento.' using errcode = '42501'; end if;
  if not org_has_feature(e.org_id, 'crm') then
    raise exception 'La ficha de huéspedes está en un plan superior.' using errcode = 'P0001'; end if;
  return query
  with base as (
    select coalesce(nullif(lower(trim(g.email)), ''), nullif(regexp_replace(coalesce(g.phone, ''), '\D', '', 'g'), ''), g.id::text) as clave,
           g.full_name, g.email, g.phone, g.created_at, r.check_in, r.check_out, r.total_ars, r.status
    from guests g join reservations r on r.guest_id = g.id
    where g.establishment_id = e.id and r.status <> 'cancelada')
  select (array_agg(b.full_name order by b.created_at desc))[1],
         (array_agg(b.email order by b.created_at desc) filter (where b.email is not null))[1],
         (array_agg(b.phone order by b.created_at desc) filter (where b.phone is not null))[1],
         count(*)::int,
         sum(b.check_out - b.check_in)::int,
         sum(coalesce(b.total_ars, 0)),
         max(b.check_in) filter (where b.check_in < (now() at time zone 'America/Argentina/Buenos_Aires')::date),
         min(b.check_in) filter (where b.check_in >= (now() at time zone 'America/Argentina/Buenos_Aires')::date),
         count(*) > 1
  from base b
  group by b.clave
  having p_buscar is null or bool_or(b.full_name ilike '%' || p_buscar || '%' or b.email ilike '%' || p_buscar || '%' or b.phone ilike '%' || p_buscar || '%')
  order by greatest(max(b.check_in), '1900-01-01') desc
  limit 500;
end $$;
grant execute on function public.mis_huespedes to authenticated;
