# ANDÁ · v0.1.0

Plataforma de alojamientos de toda la Argentina. Los alojamientos pagan un plan mensual fijo (en USD, cobrado en pesos) y **no pagan comisión por reserva**.

Hecho con Next.js 16 (App Router), TypeScript y Supabase (base de datos, cuentas y seguridad por filas). Sin librerías de diseño: CSS propio con la paleta y la tipografía de la ficha de marca.

## Qué incluye esta versión

**Sitio público**
- `/` Inicio para viajeros con escenas creativas, buscador y alojamientos publicados.
- `/alojamientos` Buscador con provincia, ciudad, tipo y huéspedes (datos reales de la base).
- `/alojamiento/[slug]` Ficha pública: descripción, servicios, habitaciones, horarios, políticas, botón de WhatsApp con mensaje precargado (desde el plan Conectá) y solicitud de reserva online (desde Reservá). Incluye datos estructurados para Google.
- `/publicar-alojamiento` Página para propietarios: cero comisiones, calculadora de ahorro, planes y comparación, herramientas.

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

**Actualizar la cotización del dólar** (se usa para mostrar los planes en pesos):

```sql
insert into exchange_rates (ars_per_usd, source, valid_on) values (1650, 'Dólar oficial Banco Nación, venta', current_date);
```

**Cambiar precios o funciones de un plan:** editá la tabla `subscription_plans` en el Table Editor. La web toma los cambios sola.

## Pendiente para las próximas etapas
- Subida de fotos y videos desde el panel (Supabase Storage) con límite por plan. Hoy la portada se carga con un enlace https.
- Cobro de suscripciones con Mercado Pago (necesita las credenciales de tu cuenta de Mercado Pago). Hoy el cambio de plan se pide desde el panel y lo activa la administración.
- Emails propios con Resend (confirmación de reserva, avisos). Hoy Supabase manda los emails de cuenta.
- Panel ANDÁ Admin en la web (hoy se administra desde Supabase).
- Tarifas por temporada en pantalla (la tabla `room_rates` ya existe).
- Funciones de Gestioná y Crecé: huéspedes, portal del huésped, tareas, caja, mensajes automáticos, ANDÁ AI, publicidad.
- Mapa en el buscador.
