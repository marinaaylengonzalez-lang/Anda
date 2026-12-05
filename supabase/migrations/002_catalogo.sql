-- =====================================================================
-- ANDÁ · Migración 002 · Catálogo inicial de perfiles informativos · v1.0
-- Alojamientos reconocidos de cinco destinos, cargados con datos públicos mínimos
-- (nombre, tipo, ciudad y provincia). Sin fotos, precios, puntajes ni reseñas de terceros.
-- Cada ficha dice "Perfil informativo" y el dueño puede reclamarla gratis.
-- Correr DESPUÉS de 001_base.sql.
-- =====================================================================

insert into public.establishments (org_id, slug, name, type_code, province_id, city, description, status, claimed, source, verified_on)
select '00000000-0000-0000-0000-00000000a0da', 'tmp', c.nombre, c.tipo, c.prov, c.ciudad,
       (select name from public.establishment_types where code = c.tipo) || ' en ' || c.ciudad || ', ' ||
       (select name from public.provinces where id = c.prov) ||
       '. Perfil informativo creado por ANDÁ con datos públicos. Si sos el propietario o administrador, reclamalo gratis para sumar fotos, servicios, habitaciones y contacto directo.',
       'publicado', false, 'Selección ANDÁ a partir de guías públicas de turismo', current_date
from (values
  -- Puerto Iguazú, Misiones
  ('Gran Meliá Iguazú', 'hotel', 14, 'Puerto Iguazú'),
  ('Loi Suites Iguazú', 'hotel', 14, 'Puerto Iguazú'),
  ('Iguazú Grand Hotel', 'resort', 14, 'Puerto Iguazú'),
  ('Hotel Saint George', 'hotel', 14, 'Puerto Iguazú'),
  ('Amérian Portal del Iguazú', 'hotel', 14, 'Puerto Iguazú'),
  ('Overo Lodge & Selva', 'lodge', 14, 'Puerto Iguazú'),
  ('La Reserva Virgin Lodge', 'lodge', 14, 'Puerto Iguazú'),
  -- San Carlos de Bariloche, Río Negro
  ('Llao Llao Hotel & Resort', 'resort', 16, 'San Carlos de Bariloche'),
  ('Alma del Lago Suites', 'hotel', 16, 'San Carlos de Bariloche'),
  ('Radisson Blu Bariloche', 'hotel', 16, 'San Carlos de Bariloche'),
  ('Los Juncos', 'hotel-boutique', 16, 'San Carlos de Bariloche'),
  ('Hotel Panamericano Bariloche', 'hotel', 16, 'San Carlos de Bariloche'),
  ('Hampton by Hilton Bariloche', 'hotel', 16, 'San Carlos de Bariloche'),
  -- El Calafate, Santa Cruz
  ('Xelena Hotel & Suites', 'hotel', 20, 'El Calafate'),
  ('Mirador del Lago Hotel', 'hotel', 20, 'El Calafate'),
  ('Calafate Parque Hotel', 'hotel', 20, 'El Calafate'),
  ('Hotel Kosten Aike', 'hotel', 20, 'El Calafate'),
  ('Los Sauces Casa Patagónica', 'hotel-boutique', 20, 'El Calafate'),
  ('Alto Calafate Hotel Patagónico', 'hotel', 20, 'El Calafate'),
  -- Salta
  ('Hotel Alejandro I', 'hotel', 17, 'Salta'),
  ('Solar de la Plaza', 'hotel-boutique', 17, 'Salta'),
  ('Sheraton Salta Hotel', 'hotel', 17, 'Salta'),
  ('Design Suites Salta', 'hotel', 17, 'Salta'),
  ('Hotel Colonial Salta', 'hotel', 17, 'Salta'),
  -- Mendoza
  ('Park Hyatt Mendoza', 'hotel', 13, 'Mendoza'),
  ('Hualta Winery Hotel', 'hotel-boutique', 13, 'Mendoza'),
  ('Cavas Wine Lodge', 'lodge', 13, 'Luján de Cuyo'),
  ('Lodge Atamisque', 'lodge', 13, 'Tupungato'),
  ('Posada Salentein', 'posada', 13, 'Tunuyán')
) as c(nombre, tipo, prov, ciudad)
where not exists (select 1 from public.establishments e where e.name = c.nombre and e.city = c.ciudad);
