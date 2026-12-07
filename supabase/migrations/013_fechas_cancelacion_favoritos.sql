-- RentalMundo · Migración 013 · Buscar por fechas libres, días ocupados, cancelación y favoritos · v1.0

-- ¿Una unidad está libre entre dos fechas? Mira reservas tomadas, bloqueos y calendarios de otros canales.
create or replace function public.unidad_libre(p_room uuid, p_in date, p_out date) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from reservations x where x.room_id = p_room and x.status not in ('pendiente','cancelada')
                       and daterange(x.check_in, x.check_out, '[)') && daterange(p_in, p_out, '[)'))
     and not exists (select 1 from availability_blocks b where b.room_id = p_room
                       and daterange(b.starts_on, b.ends_on, '[)') && daterange(p_in, p_out, '[)'))
     and not exists (select 1 from channel_events c where c.room_id = p_room
                       and daterange(c.starts_on, c.ends_on, '[)') && daterange(p_in, p_out, '[)'))
$$;
grant execute on function public.unidad_libre to anon, authenticated;

-- 1. Buscador: con fechas, solo alojamientos con lugar (y el precio "desde" de lo que queda libre)
drop function if exists public.buscar_alojamientos(smallint, text, text, int, int, int);
create function public.buscar_alojamientos(
  p_provincia smallint default null, p_ciudad text default null, p_tipo text default null,
  p_huespedes int default null, p_limite int default 24, p_desde int default 0,
  p_entrada date default null, p_salida date default null)
returns table (slug text, name text, type_name text, province text, city text, resumen text,
               cover_url text, foto text, desde_ars numeric, whatsapp boolean, reserva_online boolean,
               destacado boolean, informativo boolean, puntaje numeric, opiniones int, descuento_socio numeric, verificado boolean, lat numeric, lng numeric, disponible boolean)
language sql stable security definer set search_path = public as $$
  select x.slug, x.name, x.type_name, x.province, x.city, x.resumen, x.cover_url, x.foto, x.desde_ars, x.whatsapp,
         x.reserva_online, x.destacado, x.informativo, x.puntaje, x.opiniones, x.descuento_socio, x.verificado, x.lat, x.lng, x.disponible
  from (
    select e.slug, e.name, t.name as type_name, p.name as province, e.city, left(e.description, 180) as resumen, e.cover_url,
           (select f.path from establishment_photos f where f.establishment_id = e.id order by f.sort, f.created_at limit 1) as foto,
           (select min(r.base_price_ars) from rooms r where r.establishment_id = e.id and r.active
              and (p_huespedes is null or r.capacity >= p_huespedes)
              and (p_entrada is null or p_salida is null or unidad_libre(r.id, p_entrada, p_salida))) as desde_ars,
           -- Con fechas: ¿queda al menos una unidad libre? Sin habitaciones cargadas no se sabe (null)
           case when p_entrada is null or p_salida is null then null
                when not exists (select 1 from rooms r where r.establishment_id = e.id and r.active) then null
                else exists (select 1 from rooms r where r.establishment_id = e.id and r.active
                             and (p_huespedes is null or r.capacity >= p_huespedes) and unidad_libre(r.id, p_entrada, p_salida)) end as disponible,
           org_has_feature(e.org_id, 'whatsapp') and e.whatsapp is not null as whatsapp,
           org_has_feature(e.org_id, 'reservas_online') as reserva_online,
           org_has_feature(e.org_id, 'destacado') as destacado,
           not e.claimed as informativo,
           (select round(avg(v.rating)::numeric, 1) from reviews v where v.establishment_id = e.id and v.status = 'publicada') as puntaje,
           (select count(*)::int from reviews v where v.establishment_id = e.id and v.status = 'publicada') as opiniones,
           descuento_socio(e.id) as descuento_socio,
           e.claimed and org_has_feature(e.org_id, 'verificado') as verificado,
           e.lat, e.lng, plan_rank(e.org_id) as rango, e.claimed, e.updated_at
    from establishments e
    left join establishment_types t on t.code = e.type_code
    left join provinces p on p.id = e.province_id
    where e.status = 'publicado' and e.deleted_at is null
      and (p_salida is null or p_entrada is null or p_salida > p_entrada)
      and (p_provincia is null or e.province_id = p_provincia)
      and (p_ciudad is null or extensions.unaccent(lower(e.city)) like '%' || extensions.unaccent(lower(p_ciudad)) || '%')
      and (p_tipo is null or e.type_code = p_tipo)
      and (p_huespedes is null or exists (select 1 from rooms r where r.establishment_id = e.id and r.active and r.capacity >= p_huespedes)
           or not exists (select 1 from rooms r where r.establishment_id = e.id))
  ) x
  where x.disponible is distinct from false
  order by (x.disponible is true) desc, x.rango + case when x.descuento_socio > 0 then 1 else 0 end desc, x.claimed desc, x.puntaje desc nulls last, x.updated_at desc
  limit least(greatest(p_limite, 1), 48) offset greatest(p_desde, 0)
$$;
grant execute on function public.buscar_alojamientos to anon, authenticated;

-- 2. Días sin lugar en un alojamiento publicado (todas sus unidades ocupadas), para el calendario de la ficha
create or replace function public.dias_completos(p_slug text, p_desde date default null, p_dias int default 90) returns setof date
language sql stable security definer set search_path = public as $$
  with e as (select id from establishments where slug = p_slug and status = 'publicado' and deleted_at is null),
       u as (select r.id from rooms r join e on r.establishment_id = e.id where r.active),
       d as (select generate_series(coalesce(p_desde, (now() at time zone 'America/Argentina/Buenos_Aires')::date),
                                    coalesce(p_desde, (now() at time zone 'America/Argentina/Buenos_Aires')::date) + least(greatest(p_dias, 1), 180) - 1,
                                    interval '1 day')::date as dia)
  select d.dia from d
  where exists (select 1 from u)
    and not exists (select 1 from u where unidad_libre(u.id, d.dia, d.dia + 1))
  order by d.dia
$$;
grant execute on function public.dias_completos to anon, authenticated;

-- 3. Política de cancelación estándar, elegida por el alojamiento y mostrada junto al precio
alter table public.establishments add column if not exists cancel_policy text check (cancel_policy in ('flexible','moderada','estricta'));
do $$
declare v text := pg_get_functiondef('public.ficha_publica(text)'::regprocedure);
begin
  if v not like '%cancel_policy%' then
    execute replace(v, '''iva_extranjeros'', e.foreign_vat_refund,', '''iva_extranjeros'', e.foreign_vat_refund, ''cancelacion'', e.cancel_policy,');
  end if;
end $$;

-- 4. Favoritos de los viajeros con cuenta
create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, establishment_id)
);
alter table public.favorites enable row level security;
create policy propios_ver on public.favorites for select using (user_id = auth.uid());
create policy propios_sumar on public.favorites for insert with check (user_id = auth.uid());
create policy propios_quitar on public.favorites for delete using (user_id = auth.uid());
grant select, insert, delete on public.favorites to authenticated;
