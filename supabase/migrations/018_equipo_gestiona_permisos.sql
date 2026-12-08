-- RentalMundo · Migración 018 · Equipo desde Gestioná, permisos por rol en la base y versión de la base · v1.0
-- Requiere la 017 aplicada.

-- ---------- 1. Equipo: solo Gestioná (hasta 5 personas) y Pro (sin límite) ----------
update public.subscription_plans set features = (select array_agg(distinct x) from unnest(features || '{equipo}'::text[]) x)
  where code in ('gestiona', 'pro');
update public.subscription_plans set features = array_remove(features, 'equipo'), max_users = 1
  where code in ('aparece', 'conecta', 'reserva');

-- Si el plan deja de incluir equipo, el dueño sigue entrando y el resto queda en pausa (no se borra a nadie)
create or replace function public.is_member(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members m where m.org_id = p_org and m.user_id = auth.uid()
                 and (m.role = 'owner' or org_has_feature(p_org, 'equipo')))
$$;

-- Cada persona ve siempre su propia membresía (así el panel le explica que está en pausa)
drop policy if exists propia on public.organization_members;
create policy propia on public.organization_members for select using (user_id = auth.uid());

-- Dueño o encargado: ficha, unidades, precios, fotos, videos y canales
create or replace function public.es_gestor(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(is_member(p_org) and mi_rol(p_org) in ('owner', 'admin'), false)
$$;

-- Todos menos limpieza: reservas, huéspedes, cobros de reservas y bloqueos de fechas
create or replace function public.puede_operar(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(is_member(p_org) and mi_rol(p_org) in ('owner', 'admin', 'recepcion'), false)
$$;
revoke execute on function public.es_gestor, public.puede_operar from public, anon;
grant execute on function public.es_gestor, public.puede_operar to authenticated;

-- ---------- 2. Invitaciones: solo con un plan que incluya equipo ----------
create or replace function public.cupo_equipo_libre(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select org_has_feature(p_org, 'equipo') and (
    (effective_plan(p_org)).max_users is null
    or (select count(*) from organization_members where org_id = p_org)
     + (select count(*) from invitaciones where org_id = p_org and accepted_at is null and expires_at > now())
     < (effective_plan(p_org)).max_users)
$$;

create or replace function public.crear_invitacion(p_org uuid, p_email text, p_rol text) returns text
language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(p_email)); v_token text;
begin
  if not es_dueno(p_org) then raise exception 'Solo el dueño puede invitar al equipo.' using errcode = '42501'; end if;
  if not org_has_feature(p_org, 'equipo') then raise exception 'El equipo está disponible desde el plan Gestioná.' using errcode = 'P0001'; end if;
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

create or replace function public.aceptar_invitacion(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare i invitaciones; v_email text;
begin
  if auth.uid() is null then raise exception 'Ingresá para aceptar la invitación.' using errcode = '42501'; end if;
  select * into i from invitaciones where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if i.id is null or i.accepted_at is not null or i.expires_at < now() then
    raise exception 'La invitación no existe o venció. Pedile al dueño que te mande una nueva.' using errcode = 'P0001';
  end if;
  if not org_has_feature(i.org_id, 'equipo') then
    raise exception 'El plan de este alojamiento ya no incluye equipo. Avisale al dueño.' using errcode = 'P0001';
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

-- ---------- 3. Ficha, unidades, precios, fotos, videos y canales: dueño o encargado ----------
drop policy if exists crear on public.establishments;
create policy crear on public.establishments for insert with check (es_gestor(org_id));
drop policy if exists editar on public.establishments;
create policy editar on public.establishments for update using (es_gestor(org_id) or is_admin()) with check (es_gestor(org_id) or is_admin());

drop policy if exists crear on public.rooms;
create policy crear on public.rooms for insert with check (
  es_gestor(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'reservas'));
drop policy if exists editar on public.rooms;
create policy editar on public.rooms for update using (es_gestor(est_org(establishment_id)))
  with check (es_gestor(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'reservas'));
drop policy if exists borrar on public.rooms;
create policy borrar on public.rooms for delete using (
  es_gestor(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'reservas'));

drop policy if exists equipo on public.room_rates;
drop policy if exists ver on public.room_rates;
drop policy if exists gestor on public.room_rates;
create policy ver on public.room_rates for select using (is_member(room_org(room_id)));
create policy gestor on public.room_rates for all using (es_gestor(room_org(room_id)))
  with check (es_gestor(room_org(room_id)) and org_has_feature(room_org(room_id), 'reservas'));

drop policy if exists equipo on public.rate_plans;
drop policy if exists ver on public.rate_plans;
drop policy if exists gestor on public.rate_plans;
create policy ver on public.rate_plans for select using (is_member(est_org(establishment_id)) or is_admin());
create policy gestor on public.rate_plans for all using (es_gestor(est_org(establishment_id)) or is_admin())
  with check (es_gestor(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'tarifas'));

drop policy if exists equipo on public.promotions;
drop policy if exists ver on public.promotions;
drop policy if exists gestor on public.promotions;
create policy ver on public.promotions for select using (is_member(est_org(establishment_id)) or is_admin());
create policy gestor on public.promotions for all using (es_gestor(est_org(establishment_id)) or is_admin())
  with check (es_gestor(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'tarifas'));

drop policy if exists equipo on public.channels;
drop policy if exists ver on public.channels;
drop policy if exists gestor on public.channels;
create policy ver on public.channels for select using (is_member(room_org(room_id)) or is_admin());
create policy gestor on public.channels for all using (es_gestor(room_org(room_id)) or is_admin())
  with check (es_gestor(room_org(room_id)) and org_has_feature(room_org(room_id), 'canales'));

drop policy if exists subir on public.establishment_photos;
create policy subir on public.establishment_photos for insert with check (
  es_gestor(est_org(establishment_id)) and puede_subir_foto(establishment_id::text) and split_part(path, '/', 1) = establishment_id::text);
drop policy if exists ordenar on public.establishment_photos;
create policy ordenar on public.establishment_photos for update using (es_gestor(est_org(establishment_id)))
  with check (es_gestor(est_org(establishment_id)));
drop policy if exists borrar on public.establishment_photos;
create policy borrar on public.establishment_photos for delete using (es_gestor(est_org(establishment_id)) or is_admin());

drop policy if exists subir on public.establishment_videos;
create policy subir on public.establishment_videos for insert with check (
  es_gestor(est_org(establishment_id)) and puede_subir_video(establishment_id::text) and split_part(path, '/', 1) = establishment_id::text);
drop policy if exists editar on public.establishment_videos;
create policy editar on public.establishment_videos for update using (es_gestor(est_org(establishment_id)))
  with check (es_gestor(est_org(establishment_id)));
drop policy if exists borrar on public.establishment_videos;
create policy borrar on public.establishment_videos for delete using (es_gestor(est_org(establishment_id)) or is_admin());

drop policy if exists "anda fotos subir" on storage.objects;
create policy "anda fotos subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.puede_subir_foto((storage.foldername(name))[1])
              and public.es_gestor(public.est_org(((storage.foldername(name))[1])::uuid)));
drop policy if exists "anda fotos borrar" on storage.objects;
create policy "anda fotos borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         and public.es_gestor(public.est_org(((storage.foldername(name))[1])::uuid)));
drop policy if exists "rm videos subir" on storage.objects;
create policy "rm videos subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and public.puede_subir_video((storage.foldername(name))[1])
              and public.es_gestor(public.est_org(((storage.foldername(name))[1])::uuid)));
drop policy if exists "rm videos borrar" on storage.objects;
create policy "rm videos borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         and public.es_gestor(public.est_org(((storage.foldername(name))[1])::uuid)));

-- ---------- 4. Reservas, huéspedes y cobros: todos menos limpieza ----------
drop policy if exists equipo on public.availability_blocks;
create policy equipo on public.availability_blocks for all using (puede_operar(room_org(room_id)))
  with check (puede_operar(room_org(room_id)) and org_has_feature(room_org(room_id), 'reservas'));

drop policy if exists equipo on public.guests;
create policy equipo on public.guests for all using (puede_operar(est_org(establishment_id)))
  with check (puede_operar(est_org(establishment_id)));

drop policy if exists equipo on public.reservations;
create policy equipo on public.reservations for select using (puede_operar(est_org(establishment_id)) or is_admin());
drop policy if exists crear on public.reservations;
create policy crear on public.reservations for insert with check (
  puede_operar(est_org(establishment_id)) and org_has_feature(est_org(establishment_id), 'reservas'));
drop policy if exists editar on public.reservations;
create policy editar on public.reservations for update using (puede_operar(est_org(establishment_id)))
  with check (puede_operar(est_org(establishment_id)));

drop policy if exists equipo on public.reservation_payments;
create policy equipo on public.reservation_payments for all using (
  exists (select 1 from reservations r where r.id = reservation_id and puede_operar(est_org(r.establishment_id))))
  with check (exists (select 1 from reservations r where r.id = reservation_id and puede_operar(est_org(r.establishment_id))
                      and org_has_feature(est_org(r.establishment_id), 'reservas')));

-- ---------- 5. Limpieza: ve sus unidades y quién entra o sale, sin datos del huésped ni precios ----------
create or replace function public.limpieza_del_dia(p_est uuid)
returns table (id uuid, name text, type_name text, limpieza text, entran int, sale boolean, ocupada boolean)
language sql stable security definer set search_path = public as $$
  with h as (select (now() at time zone 'America/Argentina/Buenos_Aires')::date as d),
  t as (select array['sena_pendiente', 'confirmada', 'parcialmente_pagada', 'pagada', 'check_in'] as ocupan)
  select r.id, r.name, r.type_name, r.limpieza,
    (select (x.adults + x.children)::int from reservations x, h, t
      where x.room_id = r.id and x.check_in = h.d and x.status = any(t.ocupan) limit 1),
    exists (select 1 from reservations x, h, t
      where x.room_id = r.id and x.check_out = h.d and x.status = any(t.ocupan || 'finalizada'::text)),
    exists (select 1 from reservations x, h, t
      where x.room_id = r.id and x.check_in < h.d and x.check_out > h.d and x.status = any(t.ocupan))
  from rooms r
  where r.establishment_id = p_est and r.active
    and is_member(est_org(p_est)) and org_has_feature(est_org(p_est), 'reservas')
  order by r.name
$$;
revoke execute on function public.limpieza_del_dia from public, anon;
grant execute on function public.limpieza_del_dia to authenticated;

-- ---------- 6. Versión de la base: la web avisa si falta correr una migración ----------
create or replace function public.version_base() returns int
language sql immutable as $$ select 18 $$;
grant execute on function public.version_base to anon, authenticated;
