-- ANDÁ · Migración 010 · Avisos por email y mapa en el buscador · v1.0

-- Cada reserva recuerda el idioma del viajero y si ya se avisó por email
alter table public.reservations add column if not exists lang text not null default 'es' check (lang in ('es','en','pt'));
alter table public.reservations add column if not exists aviso_enviado_at timestamptz;

-- Datos para avisar una solicitud nueva. Solo sirve una vez, dentro de los 15 minutos,
-- y solo para quien la hizo (código + email del huésped). Lo usa el servidor para mandar los emails.
create or replace function public.aviso_nueva_reserva(p_code text, p_email text, p_lang text default 'es') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r reservations; g guests; e establishments;
begin
  select * into r from reservations where code = upper(trim(p_code)) and aviso_enviado_at is null and created_at > now() - interval '15 minutes';
  if not found then return null; end if;
  select * into g from guests where id = r.guest_id;
  if g.email is null or lower(g.email) <> lower(trim(coalesce(p_email, ''))) then return null; end if;
  select * into e from establishments where id = r.establishment_id;
  update reservations set aviso_enviado_at = now(), lang = case when p_lang in ('es','en','pt') then p_lang else 'es' end where id = r.id;
  return jsonb_build_object(
    'code', r.code, 'viajero', g.full_name, 'email', g.email, 'telefono', g.phone,
    'alojamiento', e.name, 'slug', e.slug, 'email_alojamiento', e.email,
    -- Si el alojamiento no cargó email de contacto, el aviso va al email de la cuenta del dueño
    'avisar_a', coalesce(nullif(e.email, ''), (select u.email from organization_members m join auth.users u on u.id = m.user_id
                                                where m.org_id = e.org_id order by (m.role = 'owner') desc, m.created_at limit 1)),
    'habitacion', (select type_name from rooms where id = r.room_id), 'check_in', r.check_in, 'check_out', r.check_out,
    'adultos', r.adults, 'ninos', r.children, 'total', r.total_ars, 'limpieza', r.cleaning_ars, 'iva', r.vat_ars, 'iva_modo', r.vat_mode, 'notas', r.notes);
end $$;
revoke execute on function public.aviso_nueva_reserva from public;
grant execute on function public.aviso_nueva_reserva to anon, authenticated;

-- Buscador con coordenadas para el mapa
drop function public.buscar_alojamientos(smallint, text, text, int, int, int);
create function public.buscar_alojamientos(
  p_provincia smallint default null, p_ciudad text default null, p_tipo text default null,
  p_huespedes int default null, p_limite int default 24, p_desde int default 0)
returns table (slug text, name text, type_name text, province text, city text, resumen text,
               cover_url text, foto text, desde_ars numeric, whatsapp boolean, reserva_online boolean,
               destacado boolean, informativo boolean, puntaje numeric, opiniones int, descuento_socio numeric, verificado boolean, lat numeric, lng numeric)
language sql stable security definer set search_path = public as $$
  select x.slug, x.name, x.type_name, x.province, x.city, x.resumen, x.cover_url, x.foto, x.desde_ars, x.whatsapp,
         x.reserva_online, x.destacado, x.informativo, x.puntaje, x.opiniones, x.descuento_socio, x.verificado, x.lat, x.lng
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
           e.lat, e.lng, plan_rank(e.org_id) as rango, e.claimed, e.updated_at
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
