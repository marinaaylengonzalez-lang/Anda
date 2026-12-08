import { createClient } from '@supabase/supabase-js'
import { SITIO } from '@/lib/seo'

// Resumen del sitio para asistentes de IA (formato llms.txt: https://llmstxt.org). Se actualiza cada hora.
export const dynamic = 'force-dynamic'
export const revalidate = 3600

const pesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })

export async function GET() {
  let planes = '', alojamientos = ''
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (url && clave) {
    try {
      const sb = createClient(url, clave, { auth: { persistSession: false } })
      const [{ data: p }, { data: e }] = await Promise.all([
        sb.from('subscription_plans').select('name, tagline, ars_price').eq('active', true).order('sort'),
        sb.rpc('buscar_alojamientos', { p_limite: 48 }),
      ])
      planes = (p ?? []).map((x) => `- ${x.name}: ${x.ars_price ? `${pesos.format(Number(x.ars_price))} por mes` : 'gratis'}${x.tagline ? ` (${x.tagline})` : ''}`).join('\n')
      alojamientos = ((e ?? []) as { slug: string; name: string; type_name: string | null; city: string | null; province: string | null; informativo: boolean }[])
        .filter((x) => !x.informativo)
        .map((x) => `- [${x.name}](${SITIO}/alojamiento/${x.slug}): ${[x.type_name, x.city, x.province].filter(Boolean).join(', ')}`).join('\n')
    } catch { /* sin base, el resumen sale igual sin las listas */ }
  }

  const texto = `# RentalMundo

> RentalMundo es una plataforma argentina de alojamientos (hoteles, cabañas, departamentos, hostels, glamping y más) donde el viajero reserva directo con el alojamiento. RentalMundo no cobra comisión por reserva: los alojamientos pagan un plan mensual fijo en pesos.

## Para viajeros
- Buscar alojamientos en Argentina y Brasil por provincia o estado, ciudad, tipo y cantidad de huéspedes: ${SITIO}/alojamientos
- Se puede pedir una reserva sin crear cuenta (nombre, email y teléfono). El alojamiento la confirma y avisa por email.
- Con cuenta gratis, algunos alojamientos ofrecen un descuento exclusivo para socios.
- Contacto directo con el alojamiento por WhatsApp desde cada ficha.
- Cada ficha indica si el precio incluye IVA y si hay cargo de limpieza. Algunos alojamientos bonifican el IVA a turistas extranjeros.
- El sitio está en castellano, inglés (?lang=en) y portugués (?lang=pt).
- Seguir una reserva sin cuenta: ${SITIO}/mi-reserva

## Para alojamientos
- Publicar un alojamiento y ver los planes: ${SITIO}/publicar-alojamiento
- Sin comisión por reserva en ningún plan. Herramientas incluidas según el plan: reservas online, calendario, sincronización de calendario con Booking y Airbnb (iCal), tarifas y promociones, estadísticas, ficha de huéspedes y app para el celular.
${planes ? `\n### Planes\n${planes}\n- Todo alojamiento nuevo arranca con 30 días gratis del plan Reservá (reservas online y gestor de reservas). Después sigue en el plan gratis sin perder nada.\n` : ''}${alojamientos ? `\n## Alojamientos destacados\n${alojamientos}\n` : ''}
## Más información
- Mapa del sitio: ${SITIO}/sitemap.xml
`
  return new Response(texto, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
