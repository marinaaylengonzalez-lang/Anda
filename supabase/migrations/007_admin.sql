-- =====================================================================
-- ANDÁ · Migración 007 · Panel de administración · v1.0
-- Funciones que usa /admin. Todas verifican que quien llama sea administrador (profiles.is_admin).
-- Correr DESPUÉS de 006. Se puede correr más de una vez.
-- =====================================================================

create or replace function public.exigir_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Solo la administración de ANDÁ puede hacer esto.' using errcode = '42501'; end if;
end $$;

-- Métricas generales
create or replace function public.admin_metricas() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_mes timestamptz := date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';
begin
  perform exigir_admin();
  return jsonb_build_object(
    'publicados', (select count(*) from establishments where status = 'publicado' and claimed and deleted_at is null),
    'borradores', (select count(*) from establishments where status = 'borrador' and deleted_at is null),
    'informativos', (select count(*) from establishments where not claimed and deleted_at is null),
    'viajeros', (select count(*) from profiles where account_type = 'viajero'),
    'viajeros_mes', (select count(*) from profiles where account_type = 'viajero' and created_at >= v_mes),
    'alojamientos_mes', (select count(*) from organizations where created_at >= v_mes and id <> '00000000-0000-0000-0000-00000000a0da'),
    'reservas_mes', (select count(*) from reservations where created_at >= v_mes),
    'reservas_online_mes', (select count(*) from reservations where created_at >= v_mes and source = 'anda'),
    'reservas_sin_cuenta_mes', (select count(*) from reservations where created_at >= v_mes and source = 'anda' and traveler_id is null),
    'valor_reservas_mes', (select coalesce(sum(total_ars), 0) from reservations where created_at >= v_mes and status <> 'cancelada'),
    'con_descuento_anda', (select count(*) from establishments where member_discount_pct > 0 and deleted_at is null),
    'reclamos_pendientes', (select count(*) from property_claims where status = 'pendiente'),
    'pedidos_pendientes', (select count(*) from plan_requests where status = 'pendiente'),
    'canales_con_error', (select count(*) from channels where last_error is not null),
    'planes', (select coalesce(jsonb_agg(x order by x->>'orden'), '[]'::jsonb) from (
      select jsonb_build_object('orden', p.sort, 'code', p.code, 'name', p.name, 'precio', coalesce(p.ars_price, 0),
        'activas', (select count(*) from subscriptions s where s.plan_code = p.code and s.status = 'activa' and s.org_id <> '00000000-0000-0000-0000-00000000a0da'
                      and (s.current_period_end is null or s.current_period_end > now())),
        'prueba', (select count(*) from subscriptions s where s.plan_code = p.code and s.status = 'prueba' and s.current_period_end > now())) as x
      from subscription_plans p) t)
  );
end $$;

-- Reclamos de perfiles informativos, con los datos de quien reclama
create or replace function public.admin_reclamos(p_estado text default 'pendiente')
returns table (id uuid, created_at timestamptz, status text, role text, phone text, message text,
               establecimiento text, slug text, ciudad text, email text, nombre text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exigir_admin();
  return query
  select c.id, c.created_at, c.status, c.role, c.phone, c.message, e.name, e.slug, e.city, u.email::text, pr.full_name
  from property_claims c join establishments e on e.id = c.establishment_id
  join auth.users u on u.id = c.user_id left join profiles pr on pr.id = c.user_id
  where p_estado is null or c.status = p_estado
  order by c.created_at desc limit 200;
end $$;

create or replace function public.rechazar_reclamo(p_claim uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform exigir_admin();
  update property_claims set status = 'rechazado', resolved_at = now() where id = p_claim and status = 'pendiente';
  if not found then raise exception 'El reclamo no existe o ya fue resuelto.' using errcode = 'P0001'; end if;
end $$;

-- Alojamientos con su plan y dueño
create or replace function public.admin_alojamientos(p_buscar text default null, p_filtro text default null)
returns table (id uuid, name text, slug text, city text, province text, status text, claimed boolean, org_id uuid,
               plan_code text, plan_name text, sub_status text, period_end timestamptz, plan_vigente text,
               dueno_email text, dueno_nombre text, telefono text, reservas_mes bigint, descuento numeric, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exigir_admin();
  return query
  select e.id, e.name, e.slug, e.city, pv.name, e.status, e.claimed, e.org_id,
         s.plan_code, sp.name, s.status, s.current_period_end, (effective_plan(e.org_id)).name,
         u.email::text, pr.full_name, coalesce(pr.phone, e.phone),
         (select count(*) from reservations r where r.establishment_id = e.id
            and r.created_at >= date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires'),
         e.member_discount_pct, e.created_at
  from establishments e
  left join provinces pv on pv.id = e.province_id
  left join subscriptions s on s.org_id = e.org_id
  left join subscription_plans sp on sp.code = s.plan_code
  left join lateral (select m.user_id from organization_members m where m.org_id = e.org_id order by (m.role = 'owner') desc, m.created_at limit 1) m on true
  left join auth.users u on u.id = m.user_id
  left join profiles pr on pr.id = m.user_id
  where e.deleted_at is null
    and (p_buscar is null or e.name ilike '%' || p_buscar || '%' or e.city ilike '%' || p_buscar || '%' or u.email ilike '%' || p_buscar || '%')
    and (p_filtro is null
      or (p_filtro = 'reales' and e.claimed)
      or (p_filtro = 'informativos' and not e.claimed)
      or (p_filtro = 'pagos' and s.status = 'activa' and s.plan_code <> 'aparece')
      or (p_filtro = 'prueba' and s.status = 'prueba')
      or (p_filtro = 'borradores' and e.status = 'borrador'))
  order by e.created_at desc limit 300;
end $$;

-- Cambiar el plan de un alojamiento: activa (pago), prueba gratis o volver al gratis
create or replace function public.admin_set_plan(p_org uuid, p_plan text, p_estado text, p_dias int default 30) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform exigir_admin();
  if not exists (select 1 from subscription_plans where code = p_plan) then raise exception 'Plan inexistente.' using errcode = 'P0001'; end if;
  if p_estado not in ('activa','prueba') then raise exception 'Estado inválido.' using errcode = 'P0001'; end if;
  if p_plan <> 'aparece' and (p_dias is null or p_dias not between 1 and 400) then raise exception 'Los días van de 1 a 400.' using errcode = 'P0001'; end if;
  insert into subscriptions (org_id, plan_code, status, current_period_end)
  values (p_org, p_plan, p_estado, case when p_plan = 'aparece' then null else now() + make_interval(days => p_dias) end)
  on conflict (org_id) do update set plan_code = excluded.plan_code, status = excluded.status, current_period_end = excluded.current_period_end;
  update plan_requests set status = 'resuelto' where org_id = p_org and status = 'pendiente';
end $$;

-- Registrar un cobro manual de suscripción (transferencia, efectivo) y extender el período
create or replace function public.admin_registrar_cobro(p_org uuid, p_plan text, p_ars numeric, p_meses int default 1) returns void
language plpgsql security definer set search_path = public as $$
declare v_cambio numeric := coalesce(current_ars_per_usd(), 1); v_fin timestamptz;
begin
  perform exigir_admin();
  if p_ars is null or p_ars < 0 or p_meses not between 1 and 12 then raise exception 'Revisá el monto y los meses.' using errcode = 'P0001'; end if;
  select greatest(coalesce(current_period_end, now()), now()) into v_fin from subscriptions where org_id = p_org and status = 'activa' and plan_code = p_plan;
  v_fin := coalesce(v_fin, now()) + make_interval(months => p_meses);
  insert into subscription_payments (org_id, plan_code, usd_amount, ars_per_usd, ars_amount, provider, status)
  values (p_org, p_plan, round(p_ars / v_cambio, 2), v_cambio, p_ars, 'manual', 'aprobado');
  insert into subscriptions (org_id, plan_code, status, current_period_end) values (p_org, p_plan, 'activa', v_fin)
  on conflict (org_id) do update set plan_code = excluded.plan_code, status = 'activa', current_period_end = excluded.current_period_end;
  update plan_requests set status = 'resuelto' where org_id = p_org and status = 'pendiente';
end $$;

-- Pedidos de cambio de plan
create or replace function public.admin_pedidos()
returns table (id uuid, created_at timestamptz, org_id uuid, alojamiento text, plan_code text, plan_name text, notes text, email text, telefono text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exigir_admin();
  return query
  select r.id, r.created_at, r.org_id, o.name, r.plan_code, sp.name, r.notes, u.email::text, pr.phone
  from plan_requests r join organizations o on o.id = r.org_id join subscription_plans sp on sp.code = r.plan_code
  left join auth.users u on u.id = r.created_by left join profiles pr on pr.id = r.created_by
  where r.status = 'pendiente' order by r.created_at;
end $$;

-- Suspender o reactivar un alojamiento (lo oculta del buscador sin borrar nada)
create or replace function public.admin_estado_alojamiento(p_est uuid, p_estado text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform exigir_admin();
  if p_estado not in ('publicado','borrador','suspendido') then raise exception 'Estado inválido.' using errcode = 'P0001'; end if;
  update establishments set status = p_estado where id = p_est;
end $$;

revoke execute on function public.exigir_admin, public.admin_metricas, public.admin_reclamos, public.rechazar_reclamo, public.admin_alojamientos,
  public.admin_set_plan, public.admin_registrar_cobro, public.admin_pedidos, public.admin_estado_alojamiento from public, anon;
grant execute on function public.exigir_admin, public.admin_metricas, public.admin_reclamos, public.rechazar_reclamo, public.admin_alojamientos,
  public.admin_set_plan, public.admin_registrar_cobro, public.admin_pedidos, public.admin_estado_alojamiento, public.aprobar_reclamo to authenticated;
