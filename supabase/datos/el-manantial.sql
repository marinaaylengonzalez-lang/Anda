-- ANDÁ · Datos de Cabañas El Manantial de Iguazú · v1.0
-- Fuente: datos que dio el complejo para su web (actualizados al 19/11/2026).

-- 1) Ficha completa y publicada
update public.establishments set
  type_code = 'cabana', province_id = 14, city = 'Puerto Iguazú',
  address = 'Montecarlo 38', postal_code = '3370',
  whatsapp = '5493757548838', phone = '+54 9 3757 548838',
  check_in_time = '14:00', check_out_time = '11:00',
  amenities = array['Wi-Fi','Piscina','Estacionamiento','Aire acondicionado','Cocina','Parrilla','Ropa de cama','Toallas','TV','Jardín','Quincho','Juegos para niños'],
  policies = $p$Check-in desde las 14:00 y check-out hasta las 11:00.
La reserva se confirma con una seña.
No se admiten mascotas.
Los menores de 6 años no pagan.
No se ofrecen comidas: todas las cabañas tienen cocina y el predio tiene quincho con parrilla.$p$,
  description = $d$Complejo cerrado de cabañas en Puerto Iguazú, tranquilo y familiar, rodeado de árboles, palmeras y jardines. Está en Montecarlo 38, a unos 2,6 km del centro, a pocos minutos a pie del Biocentro Iguazú y de La Aripuca, y a 3 minutos en auto del Casino.

El predio tiene dos piletas con deck de madera y reposeras (una semi climatizada), un parque amplio con juegos para chicos y un quincho con parrilla grande y mesas para compartir en familia o con amigos.

Hay tres tipos de cabañas, de ladrillo visto y techo verde:
• Monoambiente, para 2 o 3 personas: cocina a gas, horno eléctrico y aire acondicionado.
• Familiar, de dos plantas, para 3 a 6 personas: cocina y horno a gas, aire frío/calor en la sala y en la habitación de arriba, y ventilador en la de abajo.
• Deluxe, para 4 o 5 personas: dos habitaciones y sala con aire frío/calor, cocina y horno eléctricos, parrilla propia y cochera techada privada.

Todas tienen ropa de cama, wifi, TV, heladera, vajilla completa, pava eléctrica, agua fría y caliente, y estacionamiento gratis frente a la cabaña. Los menores de 6 años no pagan.$d$,
  status = 'publicado'
where name ilike 'Cabañas El Manantial%' and deleted_at is null;

-- 2) Plan Reservá para el cliente (fotos, WhatsApp, gestor de reservas y opiniones). Cambiá el plazo si querés.
update public.subscriptions set plan_code = 'reserva', status = 'activa', current_period_end = now() + interval '30 days'
where org_id = (select org_id from public.establishments where name ilike 'Cabañas El Manantial%' and deleted_at is null limit 1);

-- 3) Tipos de cabaña con precio desde (tarifas a partir del 16/12)
insert into public.rooms (establishment_id, name, capacity, beds, description, base_price_ars)
select e.id, r.nombre, r.cap, r.camas, r.texto, r.precio
from public.establishments e,
(values
  ('Cabaña monoambiente', 3, null, 'Para 2 o 3 personas. Cocina a gas, horno eléctrico y aire acondicionado. $70.000 por noche para 2 personas y $75.000 para 3.', 70000),
  ('Cabaña familiar', 6, 'Dos plantas, dos habitaciones', 'Para 3 a 6 personas, en dos plantas. Cocina y horno a gas, aire frío/calor en la sala y en la habitación de arriba, ventilador en la de abajo. Por noche: $90.000 (3 personas), $100.000 (4), $110.000 (5) y $120.000 (6).', 90000),
  ('Cabaña deluxe', 5, 'Dos habitaciones', 'Para 4 o 5 personas. Dos habitaciones y sala con aire frío/calor, cocina y horno eléctricos, parrilla propia y cochera techada privada. Por noche: $120.000 (4 personas) y $130.000 (5).', 120000)
) as r(nombre, cap, camas, texto, precio)
where e.name ilike 'Cabañas El Manantial%' and e.deleted_at is null
  and not exists (select 1 from public.rooms x where x.establishment_id = e.id and x.name = r.nombre);

-- Control: tiene que mostrar la ficha publicada, el plan y 3 cabañas
select e.slug, e.status, (effective_plan(e.org_id)).name as plan, (select count(*) from rooms where establishment_id = e.id) as cabanas
from public.establishments e where e.name ilike 'Cabañas El Manantial%';
