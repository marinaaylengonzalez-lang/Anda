-- RentalMundo · Migración 017 · Equipo con roles y operación del día (llegadas, salidas y limpieza) · v1.0

-- ---------- Roles del equipo ----------
-- owner: dueño (todo) · admin: encargado (todo menos plan, cobros y equipo) · recepcion: reservas y huéspedes · limpieza: solo limpieza
alter table public.organization_members drop constraint if exists organization_members_role_check;
update public.organization_members set role = 'recepcion' where role = 'staff';
alter table public.organization_members alter column role set default 'recepcion';
alter table public.organization_members add constraint organization_members_role_check check (role in ('owner', 'admin', 'recepcion', 'limpieza'));

create or replace function public.mi_rol(p_org uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from organization_members where org_id = p_org and user_id = auth.uid()
$$;

create or replace function public.es_dueno(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mi_rol(p_org) = 'owner', false) or is_admin()
$$;
grant execute on function public.mi_rol, public.es_dueno to authenticated;

-- ---------- Invitaciones ----------
create table if not exists public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 160),
  role text not null check (role in ('admin', 'recepcion', 'limpieza')),
  token_hash text not null unique,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz
);
alter table public.invitaciones enable row level security;
drop policy if exists ver on public.invitaciones;
create policy ver on public.invitaciones for select using (es_dueno(org_id));
revoke all on public.invitaciones from anon, authenticated;
grant select on public.invitaciones to authenticated;

-- Cupo de personas del plan: miembros más invitaciones vigentes
create or replace function public.cupo_equipo_libre(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (effective_plan(p_org)).max_users is null
      or (select count(*) from organization_members where org_id = p_org)
       + (select count(*) from invitaciones where org_id = p_org and accepted_at is null and expires_at > now())
       < (effective_plan(p_org)).max_users
$$;

-- Devuelve el código de invitación una sola vez; en la base queda solo su huella
create or replace function public.crear_invitacion(p_org uuid, p_email text, p_rol text) returns text
language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(p_email)); v_token text;
begin
  if not es_dueno(p_org) then raise exception 'Solo el dueño puede invitar al equipo.' using errcode = '42501'; end if;
  if p_rol not in ('admin', 'recepcion', 'limpieza') then raise exception 'Elegí un rol.' using errcode = 'P0001'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Revisá el email.' using errcode = 'P0001'; end if;
  if exists (select 1 from organization_members m join auth.users u on u.id = m.user_id where m.org_id = p_org and lower(u.email) = v_email) then
    raise exception 'Esa persona ya es parte del equipo.' using errcode = 'P0001';
  end if;
  delete from invitaciones where org_id = p_org and email = v_email and accepted_at is null;
  if not cupo_equipo_libre(p_org) then
    raise exception 'Tu plan permite % personas en el equipo. Pasate a un plan superior para sumar más.', (effective_plan(p_org)).max_users using errcode = 'P0001';
  end if;
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into invitaciones (org_id, email, role, token_hash) values (p_org, v_email, p_rol, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));
  return v_token;
end $$;

-- Lo que ve quien abre el enlace de invitación (ya con sesión iniciada)
create or replace function public.ver_invitacion(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('alojamiento', coalesce((select e.name from establishments e where e.org_id = i.org_id and e.deleted_at is null order by e.created_at limit 1), o.name),
                            'rol', i.role, 'email', i.email, 'vencida', i.expires_at < now() or i.accepted_at is not null)
  from invitaciones i join organizations o on o.id = i.org_id
  where i.token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
$$;

create or replace function public.aceptar_invitacion(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare i invitaciones; v_email text;
begin
  if auth.uid() is null then raise exception 'Ingresá para aceptar la invitación.' using errcode = '42501'; end if;
  select * into i from invitaciones where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if i.id is null or i.accepted_at is not null or i.expires_at < now() then
    raise exception 'La invitación no existe o venció. Pedile al dueño que te mande una nueva.' using errcode = 'P0001';
  end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email is distinct from i.email then
    raise exception 'La invitación es para %. Ingresá con ese email.', i.email using errcode = 'P0001';
  end if;
  insert into organization_members (org_id, user_id, role) values (i.org_id, auth.uid(), i.role)
  on conflict (org_id, user_id) do nothing;
  update invitaciones set accepted_at = now() where id = i.id;
  return i.org_id;
end $$;

create or replace function public.equipo(p_org uuid)
returns table (user_id uuid, email text, role text, created_at timestamptz, yo boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (es_dueno(p_org) or mi_rol(p_org) = 'admin') then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  return query select m.user_id, u.email::text, m.role, m.created_at, m.user_id = auth.uid()
  from organization_members m join auth.users u on u.id = m.user_id where m.org_id = p_org
  order by (m.role = 'owner') desc, m.created_at;
end $$;

create or replace function public.cambiar_rol(p_org uuid, p_user uuid, p_rol text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_dueno(p_org) then raise exception 'Solo el dueño puede cambiar roles.' using errcode = '42501'; end if;
  if p_rol not in ('admin', 'recepcion', 'limpieza') or p_user = auth.uid() then raise exception 'Cambio inválido.' using errcode = 'P0001'; end if;
  update organization_members set role = p_rol where org_id = p_org and user_id = p_user and role <> 'owner';
  if not found then raise exception 'No encontramos a esa persona en el equipo.' using errcode = 'P0001'; end if;
end $$;

create or replace function public.quitar_miembro(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_dueno(p_org) then raise exception 'Solo el dueño puede quitar personas.' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'No podés quitarte a vos.' using errcode = 'P0001'; end if;
  delete from organization_members where org_id = p_org and user_id = p_user and role <> 'owner';
  if not found then raise exception 'No encontramos a esa persona en el equipo.' using errcode = 'P0001'; end if;
end $$;

create or replace function public.cancelar_invitacion(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from invitaciones where id = p_id and accepted_at is null and es_dueno(org_id);
  if not found then raise exception 'No encontramos esa invitación.' using errcode = 'P0001'; end if;
end $$;

revoke execute on function public.cupo_equipo_libre, public.crear_invitacion, public.ver_invitacion, public.aceptar_invitacion,
  public.equipo, public.cambiar_rol, public.quitar_miembro, public.cancelar_invitacion from public, anon;
grant execute on function public.crear_invitacion, public.ver_invitacion, public.aceptar_invitacion,
  public.equipo, public.cambiar_rol, public.quitar_miembro, public.cancelar_invitacion to authenticated;

-- Pedir plan: solo el dueño
drop policy if exists pedir on public.plan_requests;
create policy pedir on public.plan_requests for insert with check (es_dueno(org_id) and created_by = auth.uid());

-- ---------- Cobros, Mercado Pago y publicidad: solo el dueño ----------
create or replace function public.mp_guardar_cuenta(p_clave text, p_org uuid, p_mp_user bigint, p_titular text,
  p_token text, p_refresh text, p_vence timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  if not es_dueno(p_org) or not org_has_feature(p_org, 'cobro_mp') then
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
  if not es_dueno(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  delete from mp_cuentas where org_id = p_org;
end $$;

create or replace function public.mp_config(p_org uuid, p_pct int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_dueno(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  if p_pct is null or p_pct not between 10 and 100 then raise exception 'La seña va del 10%% al 100%%.' using errcode = 'P0001'; end if;
  update mp_cuentas set sena_pct = p_pct where org_id = p_org;
end $$;

create or replace function public.aceptar_publicidad(p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_dueno(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  update organizations set publicidad_aceptada_at = coalesce(publicidad_aceptada_at, now()) where id = p_org;
end $$;

create or replace function public.sus_registrar(p_clave text, p_org uuid, p_id text, p_plan text, p_periodo text, p_monto numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not clave_ok(p_clave) then raise exception 'Clave inválida.' using errcode = '42501'; end if;
  if not es_dueno(p_org) then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  if not exists (select 1 from subscription_plans where code = p_plan and active and code <> 'aparece') then
    raise exception 'Plan inválido.' using errcode = 'P0001';
  end if;
  insert into mp_suscripciones (id, org_id, plan_code, periodo, monto) values (p_id, p_org, p_plan, p_periodo, p_monto)
  on conflict (id) do nothing;
end $$;

-- ---------- Limpieza de cada unidad ----------
alter table public.rooms add column if not exists limpieza text not null default 'lista' check (limpieza in ('lista', 'sucia', 'limpiando'));
alter table public.rooms add column if not exists limpieza_at timestamptz;

create or replace function public.marcar_limpieza(p_room uuid, p_estado text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_estado not in ('lista', 'sucia', 'limpiando') then raise exception 'Estado inválido.' using errcode = 'P0001'; end if;
  update rooms r set limpieza = p_estado, limpieza_at = now()
  where r.id = p_room and is_member(est_org(r.establishment_id));
  if not found then raise exception 'No encontramos esa unidad.' using errcode = 'P0001'; end if;
end $$;
revoke execute on function public.marcar_limpieza from public, anon;
grant execute on function public.marcar_limpieza to authenticated;

-- Cuando el huésped se va, la unidad queda para limpiar
create or replace function public.reserva_salida_limpieza() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'finalizada' and old.status is distinct from 'finalizada' then
    update rooms set limpieza = 'sucia', limpieza_at = now() where id = new.room_id;
  end if;
  return new;
end $$;
drop trigger if exists t_salida_limpieza on public.reservations;
create trigger t_salida_limpieza after update of status on public.reservations
  for each row execute function public.reserva_salida_limpieza();
