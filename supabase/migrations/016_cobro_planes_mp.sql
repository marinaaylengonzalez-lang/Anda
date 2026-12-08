-- RentalMundo · Migración 016 · Cobro automático de los planes con Mercado Pago (suscripciones) · v1.0
-- La plata entra a la cuenta de RentalMundo. Solo el servidor (con la clave del servidor) registra estados y cobros.

create table if not exists public.mp_suscripciones (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{6,64}$'),
  org_id uuid not null references public.organizations(id) on delete cascade,
  plan_code text not null references public.subscription_plans(code),
  periodo text not null check (periodo in ('mensual', 'anual')),
  monto numeric(14,2) not null check (monto > 0),
  estado text not null default 'pending' check (char_length(estado) <= 30),
  pagos int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mp_suscripciones_org on public.mp_suscripciones (org_id, created_at desc);
alter table public.mp_suscripciones enable row level security;
drop policy if exists ver on public.mp_suscripciones;
create policy ver on public.mp_suscripciones for select using (is_member(org_id) or is_admin());
revoke all on public.mp_suscripciones from anon, authenticated;
grant select on public.mp_suscripciones to authenticated;

-- El alojamiento inicia la suscripción (el servidor la creó en Mercado Pago y la anota acá)
create or replace function public.sus_registrar(p_clave text, p_org uuid, p_id text, p_plan text, p_periodo text, p_monto numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  if not is_member(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  if not exists (select 1 from subscription_plans where code = p_plan and active and code <> 'aparece') then
    raise exception 'Plan inválido.' using errcode = 'P0001';
  end if;
  insert into mp_suscripciones (id, org_id, plan_code, periodo, monto) values (p_id, p_org, p_plan, p_periodo, p_monto)
  on conflict (id) do nothing;
end $$;

-- Cambio de estado avisado por Mercado Pago (authorized, paused, cancelled…)
create or replace function public.sus_estado(p_clave text, p_id text, p_estado text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s mp_suscripciones;
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  update mp_suscripciones set estado = left(p_estado, 30), updated_at = now() where id = p_id returning * into s;
  if s.id is null then return null; end if;
  -- Autorizada y todavía sin cobros: se activa el plan unos días mientras llega el primer cobro
  if p_estado = 'authorized' and s.pagos = 0 then
    insert into subscriptions (org_id, plan_code, status, current_period_end, provider, provider_ref)
    values (s.org_id, s.plan_code, 'activa', now() + interval '3 days', 'mercadopago', s.id)
    on conflict (org_id) do update set plan_code = excluded.plan_code, status = 'activa', provider = 'mercadopago', provider_ref = excluded.provider_ref,
      current_period_end = greatest(coalesce(subscriptions.current_period_end, now()), now() + interval '3 days');
    update plan_requests set status = 'resuelto' where org_id = s.org_id and status = 'pendiente';
  end if;
  return jsonb_build_object('org', s.org_id, 'plan', s.plan_code, 'estado', s.estado);
end $$;

-- Cobro aprobado: se anota una sola vez y extiende el período pago (1 o 12 meses)
create or replace function public.sus_cobro(p_clave text, p_id text, p_pago text, p_monto numeric) returns text
language plpgsql security definer set search_path = public as $$
declare s mp_suscripciones; v_cambio numeric := coalesce(current_ars_per_usd(), 1); v_meses int; v_fin timestamptz;
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  select * into s from mp_suscripciones where id = p_id;
  if s.id is null then raise exception 'Suscripción desconocida.' using errcode = 'P0001'; end if;
  if p_pago !~ '^[0-9A-Za-z_-]{1,64}$' or p_monto is null or p_monto < s.monto - 1 then raise exception 'Cobro inválido.' using errcode = 'P0001'; end if;
  insert into subscription_payments (org_id, plan_code, usd_amount, ars_per_usd, ars_amount, provider, provider_ref, status)
  values (s.org_id, s.plan_code, round(p_monto / v_cambio, 2), v_cambio, p_monto, 'mercadopago', 'mp-' || p_pago, 'aprobado')
  on conflict (provider_ref) do nothing;
  if not found then return 'repetido'; end if;
  v_meses := case when s.periodo = 'anual' then 12 else 1 end;
  select case when s.pagos = 0 then now() else greatest(coalesce(current_period_end, now()), now()) end
    into v_fin from subscriptions where org_id = s.org_id;
  v_fin := coalesce(v_fin, now()) + make_interval(months => v_meses);
  insert into subscriptions (org_id, plan_code, status, current_period_end, provider, provider_ref)
  values (s.org_id, s.plan_code, 'activa', v_fin, 'mercadopago', s.id)
  on conflict (org_id) do update set plan_code = excluded.plan_code, status = 'activa', current_period_end = excluded.current_period_end,
    provider = 'mercadopago', provider_ref = excluded.provider_ref;
  update mp_suscripciones set pagos = pagos + 1, estado = 'authorized', updated_at = now() where id = s.id;
  update plan_requests set status = 'resuelto' where org_id = s.org_id and status = 'pendiente';
  return 'ok';
end $$;

-- Para la administración: cobros y suscripciones
create or replace function public.admin_cobros()
returns table (fecha timestamptz, alojamiento text, plan text, monto numeric, proveedor text, referencia text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exigir_admin();
  return query
  select p.paid_at, (select e.name from establishments e where e.org_id = p.org_id and e.deleted_at is null order by e.created_at limit 1),
         pl.name, p.ars_amount, p.provider, p.provider_ref
  from subscription_payments p join subscription_plans pl on pl.code = p.plan_code
  order by p.paid_at desc limit 200;
end $$;

revoke execute on function public.sus_registrar, public.sus_estado, public.sus_cobro, public.admin_cobros from public;
grant execute on function public.sus_registrar, public.admin_cobros to authenticated;
grant execute on function public.sus_estado, public.sus_cobro to anon, authenticated;
