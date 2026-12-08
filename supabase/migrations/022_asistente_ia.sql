-- RentalMundo · Migración 022 · Asistente con IA para crear o completar la ficha hablando · v1.0
-- Guarda la conversación y lo que el dueño fue diciendo, para retomar si se corta.
-- Nada de esto se publica: la ficha solo cambia cuando el dueño revisa y toca Guardar o Publicar.

create table if not exists public.asistente_sesiones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  establishment_id uuid references public.establishments(id) on delete cascade,
  mensajes jsonb not null default '[]' check (jsonb_typeof(mensajes) = 'array' and pg_column_size(mensajes) <= 200000),
  datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) <= 50000),
  estado text not null default 'abierta' check (estado in ('abierta', 'terminada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_sesiones_user on public.asistente_sesiones (user_id, estado, updated_at desc);
alter table public.asistente_sesiones enable row level security;
drop policy if exists propias on public.asistente_sesiones;
create policy propias on public.asistente_sesiones for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop trigger if exists t_upd on public.asistente_sesiones;
create trigger t_upd before update on public.asistente_sesiones for each row execute function public.tocar_updated_at();

-- Uso por persona, para el tope diario que cuida el costo
create table if not exists public.asistente_uso (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tokens int not null check (tokens between 0 and 1000000),
  creado timestamptz not null default now()
);
create index if not exists asistente_uso_user on public.asistente_uso (user_id, creado desc);
alter table public.asistente_uso enable row level security;
drop policy if exists ver on public.asistente_uso;
create policy ver on public.asistente_uso for select using (user_id = auth.uid() or is_admin());
drop policy if exists anotar on public.asistente_uso;
create policy anotar on public.asistente_uso for insert with check (user_id = auth.uid());

create or replace function public.version_base() returns int
language sql immutable as $$ select 22 $$;
grant execute on function public.version_base to anon, authenticated;
