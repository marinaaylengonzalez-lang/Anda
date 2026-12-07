-- RentalMundo · Migración 014 · Videos tipo reel (Gestioná y Pro) y publicidad en redes (Pro) · v1.0

-- 1. Planes: Gestioná suma videos (3); Pro suma más videos (10) y salir en las publicidades de RentalMundo en redes
update public.subscription_plans set max_videos = 3,
  features = (select array_agg(distinct x) from unnest(features || '{videos}'::text[]) x) where code = 'gestiona';
update public.subscription_plans set max_videos = 10,
  features = (select array_agg(distinct x) from unnest(features || '{videos,publicidad_redes}'::text[]) x) where code = 'pro';

-- 2. Videos de cada alojamiento (verticales, tipo reel)
create table if not exists public.establishment_videos (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  path text not null,
  caption text check (char_length(caption) <= 140),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists establishment_videos_est on public.establishment_videos (establishment_id, sort);

create or replace function public.puede_subir_video(p_est text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_est uuid; v_org uuid; v_max int; v_n int;
begin
  if p_est !~ '^[0-9a-f-]{36}$' then return false; end if;
  v_est := p_est::uuid;
  v_org := est_org(v_est);
  if v_org is null or not is_member(v_org) or not org_has_feature(v_org, 'videos') then return false; end if;
  v_max := coalesce((effective_plan(v_org)).max_videos, 0);
  select count(*) into v_n from establishment_videos where establishment_id = v_est;
  return v_n < v_max;
end $$;
grant execute on function public.puede_subir_video to authenticated;

alter table public.establishment_videos enable row level security;
drop policy if exists publicos on public.establishment_videos;
drop policy if exists equipo on public.establishment_videos;
drop policy if exists subir on public.establishment_videos;
drop policy if exists editar on public.establishment_videos;
drop policy if exists borrar on public.establishment_videos;
-- Se ven en la ficha solo mientras el plan incluya videos
create policy publicos on public.establishment_videos for select using (
  exists (select 1 from establishments e where e.id = establishment_id and e.status = 'publicado' and e.deleted_at is null
          and org_has_feature(e.org_id, 'videos')));
create policy equipo on public.establishment_videos for select using (is_member(est_org(establishment_id)) or is_admin());
create policy subir on public.establishment_videos for insert with check (
  puede_subir_video(establishment_id::text) and split_part(path, '/', 1) = establishment_id::text);
create policy editar on public.establishment_videos for update using (is_member(est_org(establishment_id)))
  with check (is_member(est_org(establishment_id)));
create policy borrar on public.establishment_videos for delete using (is_member(est_org(establishment_id)) or is_admin());
grant select on public.establishment_videos to anon, authenticated;
grant insert, update, delete on public.establishment_videos to authenticated;

-- Almacenamiento: hasta 50 MB por video (el máximo del plan gratis de Supabase), MP4, MOV o WebM
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 52428800, array['video/mp4','video/quicktime','video/webm'])
on conflict (id) do nothing;
drop policy if exists "rm videos subir" on storage.objects;
drop policy if exists "rm videos borrar" on storage.objects;
create policy "rm videos subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and public.puede_subir_video((storage.foldername(name))[1]));
create policy "rm videos borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         and public.is_member(public.est_org(((storage.foldername(name))[1])::uuid)));

-- 3. Administración: alojamientos que salen en las publicidades en redes (plan con 'publicidad_redes')
create or replace function public.admin_publicidad()
returns table (id uuid, name text, slug text, city text, province text, whatsapp text, plan text,
               fotos text[], videos text[], descuento numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exigir_admin();
  return query
  select e.id, e.name, e.slug, e.city, pv.name, e.whatsapp, (effective_plan(e.org_id)).name,
         coalesce((select array_agg(f.path order by f.sort, f.created_at) from establishment_photos f where f.establishment_id = e.id), '{}'),
         coalesce((select array_agg(v.path order by v.sort, v.created_at) from establishment_videos v where v.establishment_id = e.id), '{}'),
         descuento_socio(e.id)
  from establishments e left join provinces pv on pv.id = e.province_id
  where e.status = 'publicado' and e.deleted_at is null and e.claimed and org_has_feature(e.org_id, 'publicidad_redes')
  order by e.name;
end $$;
revoke execute on function public.admin_publicidad from public, anon;
grant execute on function public.admin_publicidad to authenticated;
