# RentalMundo · v0.19.0

Plataforma de alojamientos de toda la Argentina. Los alojamientos pagan un plan mensual fijo en pesos (Aparecé gratis, Conectá $15.000, Reservá $30.000, Gestioná $50.000, Pro $80.000 hasta 10 alojamientos) y **no pagan comisión por reserva**.

Hecho con Next.js 16 (App Router), TypeScript y Supabase (base de datos, cuentas y seguridad por filas). Sin librerías de diseño: CSS propio con la paleta y la tipografía del manual de marca de RentalMundo (azules + naranja, Inter).

## Qué incluye esta versión

**Sitio público**
- `/` Inicio para viajeros con escenas creativas, buscador y alojamientos publicados.
- `/alojamientos` Buscador con provincia, ciudad, tipo y huéspedes (datos reales de la base).
- `/alojamiento/[slug]` Ficha pública: descripción, servicios, habitaciones, horarios, políticas, botón de WhatsApp con mensaje precargado (desde el plan Conectá) y solicitud de reserva online (desde Reservá). Incluye datos estructurados para Google.
- `/publicar-alojamiento` Página para propietarios: cero comisiones, calculadora de ahorro, planes y comparación, herramientas.

**Novedades v0.2.0**
- Planes nuevos con precio fijo en pesos (`subscription_plans.ars_price`).
- Catálogo inicial: 29 alojamientos conocidos (Iguazú, Bariloche, El Calafate, Salta, Mendoza) como *perfiles informativos administrados por RentalMundo*: solo datos públicos (nombre, tipo, ciudad), sin fotos, precios ni puntajes copiados de otros sitios. No se indexan en Google.
- `/reclamar/[slug]`: el dueño pide el control de su ficha; la administración lo aprueba y pasa con el plan Aparecé gratis.
- Fotos desde el panel (`/business/fotos`, desde Conectá) con límite por plan, portada y borrado.
- Opiniones verificadas: solo opina quien se alojó con reserva RentalMundo; el alojamiento responde desde `/business/opiniones` (desde Reservá).
- Gestor de reservas: buscador de disponibilidad con precio, total automático (tarifas de temporada o precio base), confirmar/rechazar, check-in/check-out, editar reserva, estado automático al registrar pagos y mensaje de confirmación por WhatsApp.

**Cuentas**
- `/login`, `/registro` (viajero), `/registro-establecimiento` (alojamiento), `/recuperar`, `/actualizar-clave`.
- Al registrarse un alojamiento se crean solos: la organización, el alojamiento en borrador y el plan gratis.
- `/mi-cuenta` El viajero ve sus solicitudes y puede cancelarlas mientras están pendientes.

**Panel del alojamiento** (`/business`)
- Inicio: indicadores del mes (reservas, ocupación, cobrado, pendientes, llegadas y salidas) y lista para completar la ficha.
- Mi alojamiento: ficha completa, publicar o despublicar, datos fiscales, sumar otro alojamiento (según plan).
- Reservas: confirmar, cambiar estado, registrar señas y pagos, cargar reservas que llegan por WhatsApp o teléfono.
- Calendario: ocupación por habitación y día, bloqueos de fechas.
- Habitaciones: capacidad, camas y precio por noche.
- Mi plan: plan vigente, vencimiento, pedido de cambio de plan y comparación.

**Seguridad**
- Cada alojamiento ve solo sus datos: lo garantiza la base (RLS), no solo la pantalla.
- Las funciones de cada plan se verifican en la base (`org_has_feature`). Los precios y funciones están en la tabla `subscription_plans`, no en el código.
- Dos reservas tomadas nunca se superponen en la misma habitación (restricción de la base).
- Auditoría de cambios en reservas, alojamientos, suscripciones y pagos.

## Puesta en marcha

### 1. Base de datos
1. En Supabase, entrá a **SQL Editor → New query**.
2. Pegá todo el contenido de `supabase/migrations/001_base.sql` y tocá **Run**. Se corre una sola vez.
3. En otra query, pegá `supabase/migrations/002_catalogo.sql` y tocá **Run** (carga el catálogo inicial).
4. En otra query, pegá `supabase/migrations/003_permisos.sql` y tocá **Run** (permisos de la API; sin esto la web no lee nada).
5. En otra query, pegá `supabase/migrations/004_precios_y_prueba.sql` y tocá **Run** (precios por habitación, por persona o con adicional; planes de prueba).
6. En otra query, pegá `supabase/migrations/005_tipos_de_habitacion.sql` y tocá **Run** (tipos de habitación con varias unidades, tamaño, servicios y estadía mínima).
7. En otra query, pegá `supabase/migrations/006_tarifas_y_canales.sql` y tocá **Run** (tarifas, promociones, descuento RentalMundo, reserva sin cuenta y canales iCal).
8. En otra query, pegá `supabase/migrations/007_admin.sql` y tocá **Run** (panel de administración en `/admin`, solo para cuentas con `is_admin = true`).
9. En otra query, pegá `supabase/migrations/008_iva_y_limpieza.sql` y tocá **Run** (IVA, limpieza, bonificación de IVA a extranjeros y desglose en cada reserva).
10. En otra query, pegá `supabase/migrations/009_planes_y_estadisticas.sql` y tocá **Run** (planes diferenciados, escalera de visibilidad, estadísticas de la ficha y ficha de huéspedes).
11. En otra query, pegá `supabase/migrations/010_avisos_y_mapa.sql` y tocá **Run** (emails de aviso de reservas y mapa en el buscador).
12. En otra query, pegá `supabase/migrations/011_rentalmundo.sql` y tocá **Run** (cambia el nombre ANDÁ por RentalMundo en los textos guardados en la base).
13. En otra query, pegá `supabase/migrations/012_seguridad.sql` y tocá **Run** (tope de solicitudes sin cuenta por alojamiento, permisos más estrictos y nombre en los mensajes).
14. En otra query, pegá `supabase/migrations/013_fechas_cancelacion_favoritos.sql` y tocá **Run** (buscar por fechas libres, días ocupados en la ficha, política de cancelación y favoritos).
15. En otra query, pegá `supabase/migrations/014_videos_y_publicidad.sql` y tocá **Run** (videos tipo reel para Gestioná y Pro, publicidad en redes para Pro).
16. En otra query, pegá `supabase/migrations/015_senas_denuncias_publicidad.sql` y tocá **Run** (seña con Mercado Pago para Gestioná y Pro, denuncias con suspensión y autorización de publicidad del plan Pro).

17. En otra query, pegá `supabase/migrations/016_cobro_planes_mp.sql` y tocá **Run** (cobro automático de los planes con Mercado Pago).
18. En otra query, pegá `supabase/migrations/017_equipo_y_limpieza.sql` y tocá **Run** (equipo con roles, invitaciones, llegadas, salidas y limpieza del día).
19. En otra query, pegá `supabase/migrations/018_equipo_gestiona_permisos.sql` y tocá **Run** (equipo solo desde Gestioná, permisos de cada rol controlados por la base y versión de la base).

20. En otra query, pegá `supabase/migrations/019_reserva_confirmada_y_avisos.sql` y tocá **Run** (administrador con todas las opciones, confirmación automática de reservas, resumen de la reserva para el viajero y avisos al celular).

21. En otra query, pegá `supabase/migrations/020_brasil.sql` y tocá **Run** (alojamientos de Brasil: país, los 27 estados y precios en reales).

**Brasil:** al registrarse, el alojamiento elige país (Argentina o Brasil) y provincia o estado. La moneda sale del país: pesos o reales, en la ficha, la cotización, las reservas y los emails. Por ahora en Brasil el plan se paga por PIX (el pedido llega a Administración → Pedidos marcado "BRASIL") y el cobro de señas con Mercado Pago es solo para Argentina.

**Panel en portugués:** cada persona elige ES o PT abajo en el menú del panel (si su navegador está en portugués, arranca solo en PT). La traducción está en `lib/panel-pt.ts`: para sumar un texto nuevo, agregá la línea "castellano": "português". Lo que no esté ahí se ve en castellano.

**Reservas online:** al reservar, el viajero pasa a una pantalla con su código y el resumen (habitación, fechas, horarios, total, dirección y cómo llegar) y recibe el mismo resumen por email. Cada alojamiento elige en Panel → Reservas si confirma cada solicitud o si se confirman solas (con seña por Mercado Pago si la tiene conectada). Cuando se confirma o se paga la seña, al viajero le llega el email de confirmación.

**Avisos al celular:** en Hoy (o Recepción) cada persona toca **Activar avisos** y su celular o compu recibe una notificación por cada reserva nueva. Usa `CRON_SECRET` (si lo cambiás, hay que volver a activarlos). En iPhone funciona con la app instalada (Safari → Compartir → Agregar a inicio).

**Red de seguridad:**
- **Versión de la base:** cada migración nueva sube `version_base()` y `lib/version.ts`. Si falta correr una, el panel de administración lo avisa arriba en rojo.
- **Pruebas automáticas:** en cada push, GitHub (pestaña **Actions**) corre las pruebas de la web (`npm test`, tipos y compilación) y arma una base desde cero con todas las migraciones para probar permisos de cada rol y que no se venda dos veces la misma unidad (`supabase/pruebas/`). Si algo falla, GitHub te manda un email.
- **Avisos de errores:** cargá en Vercel `ALERTAS_EMAIL` (tu email, sin `NEXT_PUBLIC_`). Si una página falla en el servidor, llega un email con la ruta y un código para buscarlo en Vercel → Logs. Necesita `RESEND_API_KEY`.
- **Monitor de caída:** en uptimerobot.com (gratis) creá un monitor HTTP a `https://www.rentalmundo.com/api/salud`. Responde 200 si la web y la base andan y 503 si no; te avisa por email.

**Planes con Mercado Pago:** en la app de Suscripciones de Mercado Pago Developers, cargá en **Webhooks** la URL `https://www.rentalmundo.com/api/mp/suscripciones` con el evento **Planes y suscripciones**. En Vercel cargá `MP_ACCESS_TOKEN` (Access Token de producción, tipo Secret). La plata de los planes entra a la cuenta de RentalMundo.

**Señas con Mercado Pago:** en Mercado Pago Developers creá una aplicación de Checkout Pro con modelo marketplace y cargá como URL de redirección `https://TU-SITIO/api/mp/vuelta`. En Vercel cargá `MP_CLIENT_ID` y `MP_CLIENT_SECRET` (tipo Secret, sin `NEXT_PUBLIC_`; el secreto nunca se pega en ningún chat). También hace falta `CRON_SECRET` (ver abajo). Cada alojamiento conecta su cuenta desde Panel → Cobrar señas; el dinero va directo a su cuenta y RentalMundo no lo toca.

**Equipo (Gestioná y Pro):** un administrador invita desde Panel → Equipo a otro administrador (ve todo), recepción (solo reservas) o limpieza. Cada rol tiene su pantalla: recepción arranca en **Recepción** (entran, salen, alojados, mañana) y limpieza en **Limpieza del día**, sin datos de huéspedes. Si el plan baja a uno sin equipo, solo entra el dueño y el resto queda en pausa hasta que vuelva.

**App del alojamiento en el celular:** el panel (`/business`) se adapta al celular con una barra abajo (Hoy, Calendario, + Reserva, Reservas, Más). Para instalarlo como app: abrí el panel en el celular; en Android aparece el botón **Instalar la app** en Hoy (o menú ⋮ → Instalar app) y en iPhone hay que usar Safari: Compartir → Agregar a inicio. Abre directo en "Hoy".

**Emails:** creá una cuenta en resend.com, generá una API key y cargala en Vercel (Settings → Environments → Production) como `RESEND_API_KEY`, sin el prefijo `NEXT_PUBLIC_`. Sin dominio verificado, Resend solo envía a tu propio email; cuando verifiques tu dominio, sumá `EMAIL_FROM` (por ejemplo `RentalMundo <reservas@tudominio.com.ar>`). Sin clave, la web funciona igual y no manda emails.

**Idiomas:** la parte pública (inicio, buscador, fichas, reserva y seguimiento) está en castellano, inglés y portugués. El idioma se elige arriba (ES · EN · PT) y la primera vez se toma del navegador. Las descripciones que escribe cada alojamiento se muestran como las cargó. El panel de alojamientos y la administración quedan en castellano.

### Sincronización automática de canales (Booking, Airbnb…)
- Vercel llama una vez por día a `/api/canales/sync` (está en `vercel.json`).
- En Vercel → Settings → Environment Variables creá `CRON_SECRET` (tipo **Secret**, sin `NEXT_PUBLIC_`) con una clave larga.
- En Supabase guardá la misma clave: `insert into app_settings (key, value) values ('cron_clave', 'LA-MISMA-CLAVE') on conflict (key) do update set value = excluded.value;`
- Los alojamientos también pueden tocar "Sincronizar ahora" en su panel.
- Booking y Airbnb no dan API a plataformas nuevas: la conexión es por calendario iCal (fechas ocupadas, sin precios ni datos del huésped).

### 2. Configuración de cuentas en Supabase
En **Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000` mientras probás; después, tu dominio (ej.: `https://anda.com.ar`).
- **Redirect URLs:** agregá `http://localhost:3000/auth/callback` y `https://TU-DOMINIO/auth/callback`.

En **Authentication → Providers → Email** podés dejar activada la confirmación por email (recomendado).

### 3. Correr el proyecto en tu compu
Necesitás Node.js 20 o más nuevo.

```bash
npm install
cp .env.example .env.local   # en Windows: copy .env.example .env.local
npm run dev
```

Completá `.env.local` con la URL y la clave publicable de Supabase. Abrí http://localhost:3000.

### 4. Hacerte administrador
Registrate en la web y después corré en el SQL Editor (con tu email):

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'TU-EMAIL');
```

### 5. Publicar en Vercel
1. Importá el repo en Vercel.
2. En **Settings → Environment Variables** cargá `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_SITE_URL` (tu dominio).
3. Agregá el dominio de Vercel a las Redirect URLs de Supabase.

## Tareas de administración (por ahora desde el SQL Editor)

**Activar un plan pago a un alojamiento** (cuando te lo pide desde "Mi plan"):

```sql
-- Ver pedidos pendientes
select r.created_at, o.name, r.plan_code, r.notes from plan_requests r
join organizations o on o.id = r.org_id where r.status = 'pendiente';

-- Activar el plan por 30 días y registrar el cobro
update subscriptions set plan_code = 'reserva', status = 'activa', current_period_end = now() + interval '30 days'
where org_id = (select id from organizations where name = 'NOMBRE DEL ALOJAMIENTO');
update plan_requests set status = 'resuelto' where org_id = (select id from organizations where name = 'NOMBRE DEL ALOJAMIENTO') and status = 'pendiente';
```

**Aprobar el reclamo de un alojamiento del catálogo:**

```sql
-- Ver pedidos pendientes
select c.id, e.name, c.role, c.phone, c.message, u.email, c.created_at
from property_claims c join establishments e on e.id = c.establishment_id join auth.users u on u.id = c.user_id
where c.status = 'pendiente' order by c.created_at;

-- Aprobar (verificá antes por teléfono o email que sea el alojamiento)
select aprobar_reclamo('ID-DEL-PEDIDO');
```

**Dar un plan de prueba** (todas las funciones del plan hasta la fecha; después vuelve solo al plan gratis):

```sql
update subscriptions set plan_code = 'reserva', status = 'prueba', current_period_end = now() + interval '30 days'
where org_id = (select org_id from establishments where name ilike 'NOMBRE DEL ALOJAMIENTO%' limit 1);
```

**Cambiar el precio de un plan:** `update subscription_plans set ars_price = 18000 where code = 'conecta';`

**Actualizar la cotización del dólar** (solo referencia; los planes se cobran en pesos fijos):

```sql
insert into exchange_rates (ars_per_usd, source, valid_on) values (1650, 'Dólar oficial Banco Nación, venta', current_date);
```

**Cambiar precios o funciones de un plan:** editá la tabla `subscription_plans` en el Table Editor. La web toma los cambios sola.

## Pendiente para las próximas etapas
- Subida de videos (las fotos ya están).
- Cobro de suscripciones con Mercado Pago (necesita las credenciales de tu cuenta de Mercado Pago). Hoy el cambio de plan se pide desde el panel y lo activa la administración.
- Emails propios con Resend (confirmación de reserva, avisos). Hoy Supabase manda los emails de cuenta.
- Panel RentalMundo Admin en la web (hoy se administra desde Supabase).
- Tarifas por temporada en pantalla (la tabla `room_rates` ya existe).
- Funciones de Gestioná y Pro: huéspedes, portal del huésped, tareas, caja, mensajes automáticos, RentalMundo AI, publicidad.
- Mapa en el buscador.

## SEO y GEO
- Cada página existe en castellano, inglés (`?lang=en`) y portugués (`?lang=pt`), con `hreflang` y canónica por idioma.
- Las búsquedas por provincia, ciudad y tipo son páginas indexables (`/alojamientos?provincia=14&ciudad=Puerto Iguazú`) y van en el mapa del sitio. Las que llevan fechas, huéspedes, mapa o página 2+ no se indexan.
- Datos estructurados: Organization y WebSite (con buscador) en el inicio, LodgingBusiness con habitaciones, precios, horarios y opiniones en cada ficha, BreadcrumbList, ItemList en las búsquedas y FAQPage en la página para alojamientos.
- `/llms.txt` resume el sitio para asistentes de IA. `/og.png` es la imagen para compartir en redes.
- Después de cada cambio de dominio: dar de alta el sitio en Google Search Console y Bing Webmaster Tools y enviar `/sitemap.xml`.
