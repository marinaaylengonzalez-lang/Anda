-- =====================================================================
-- ANDÁ · Migración 003 · Permisos de acceso para la web · v1.0
-- Los proyectos nuevos de Supabase no abren las tablas solas a la API.
-- Esto da el acceso de base; qué filas ve cada uno lo siguen decidiendo
-- las reglas de seguridad por filas (RLS) de la migración 001.
-- Correr DESPUÉS de 001 y 002. Se puede correr más de una vez.
-- =====================================================================

grant usage on schema public to anon, authenticated;

-- Visitantes sin cuenta: solo lo público
grant select on public.provinces, public.establishment_types, public.subscription_plans, public.exchange_rates,
                 public.establishments, public.rooms, public.establishment_photos, public.reviews
  to anon;

-- Usuarios con cuenta: acceso a las tablas, filtrado fila por fila por RLS
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Perfiles: solo se pueden editar nombre, teléfono y preferencia de novedades
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, phone, marketing_consent) on public.profiles to authenticated;

-- Historial de auditoría: solo lectura (lo escribe la base)
revoke insert, update, delete on public.audit_logs from authenticated;

-- Funciones que usan la web y las reglas de seguridad
grant execute on all functions in schema public to anon, authenticated;
