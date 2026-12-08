-- RentalMundo · Migración 023 · Tope de uso del buscador con IA para viajeros · v1.0
-- Cada consulta anota una huella anónima (no la IP: un resumen que no se puede revertir).
-- Tope por persona y tope total por día, para cuidar el costo.

create table if not exists public.busqueda_ia_uso (
  id bigint generated always as identity primary key,
  huella text not null check (huella ~ '^[0-9a-f]{64}$'),
  creado timestamptz not null default now()
);
create index if not exists busqueda_ia_uso_huella on public.busqueda_ia_uso (huella, creado desc);
create index if not exists busqueda_ia_uso_creado on public.busqueda_ia_uso (creado);
alter table public.busqueda_ia_uso enable row level security; -- sin políticas: solo la función de abajo la toca

create or replace function public.cupo_busqueda_ia(p_huella text, p_por_persona int default 30, p_total int default 3000) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_huella !~ '^[0-9a-f]{64}$' then return false; end if;
  delete from busqueda_ia_uso where creado < now() - interval '2 days';
  if (select count(*) from busqueda_ia_uso where creado > now() - interval '1 day') >= least(greatest(p_total, 1), 20000) then return false; end if;
  if (select count(*) from busqueda_ia_uso where huella = p_huella and creado > now() - interval '1 day') >= least(greatest(p_por_persona, 1), 200) then return false; end if;
  insert into busqueda_ia_uso (huella) values (p_huella);
  return true;
end $$;
revoke execute on function public.cupo_busqueda_ia from public;
grant execute on function public.cupo_busqueda_ia to anon, authenticated;

create or replace function public.version_base() returns int
language sql immutable as $$ select 23 $$;
grant execute on function public.version_base to anon, authenticated;
