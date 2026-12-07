import type { Plan } from './datos'

/**
 * Qué le da al alojamiento cada función de los planes, en sus palabras y con el lugar del panel donde se usa.
 * El orden es el de la escalera de planes: lo de arriba llega antes.
 */
export const BENEFICIOS: { code: string; nombre: string; detalle: (p: Plan) => string; href?: string }[] = [
  { code: 'fotos', nombre: 'Fotos de tu alojamiento', detalle: (p) => (p.max_photos == null ? 'Sin límite de fotos.' : `Hasta ${p.max_photos} fotos.`), href: '/business/fotos' },
  { code: 'whatsapp', nombre: 'Botón de WhatsApp', detalle: () => 'Te escriben directo, con las fechas y las personas ya cargadas.' },
  { code: 'contacto', nombre: 'Teléfono, email, web y redes', detalle: () => 'Todos tus datos de contacto a la vista en tu ficha.', href: '/business/alojamiento' },
  { code: 'verificado', nombre: 'Insignia Verificado', detalle: () => 'Aparecés como alojamiento verificado y subís un escalón en el buscador.' },
  { code: 'estadisticas_basicas', nombre: 'Estadísticas de tu ficha', detalle: () => 'Visitas, consultas por WhatsApp y en qué lugar aparecés en tu ciudad.', href: '/business/estadisticas' },
  { code: 'reservas_online', nombre: 'Reservas online sin comisión', detalle: () => 'Los viajeros piden reserva desde tu ficha, con o sin cuenta.' },
  { code: 'reservas', nombre: 'Gestor de reservas y calendario', detalle: () => 'Cargás reservas en dos pasos, ves quién entra y sale hoy y descargás todo en planilla.', href: '/business/reservas' },
  { code: 'canales', nombre: 'Booking, Airbnb y otros', detalle: () => 'Tu calendario sincronizado para no vender dos veces la misma unidad.', href: '/business/canales' },
  { code: 'tarifas', nombre: 'Tarifas, promociones y descuento RentalMundo', detalle: () => 'Temporadas, estadía larga, último momento y descuento para socios, que te sube en el buscador.', href: '/business/tarifas' },
  { code: 'responder_resenas', nombre: 'Responder opiniones', detalle: () => 'Contestás cada opinión en público y mostrás que te importa.', href: '/business/opiniones' },
  { code: 'estadisticas_reservas', nombre: 'Estadísticas de reservas', detalle: () => 'Cuántas solicitudes llegan, cuántas confirmás y cuántas vienen por el descuento.', href: '/business/estadisticas' },
  { code: 'cobro_mp', nombre: 'Seña online con tu Mercado Pago', detalle: () => 'El viajero paga la seña y entra directo en tu cuenta. La reserva se actualiza sola.', href: '/business/cobros' },
  { code: 'videos', nombre: 'Videos tipo reel', detalle: (p) => `Hasta ${p.max_videos} videos verticales en tu ficha, como los de Instagram.`, href: '/business/videos' },
  { code: 'destacado', nombre: 'Sello Destacado', detalle: () => 'Arriba de todo en tu ciudad y en la página de inicio.' },
  { code: 'crm', nombre: 'Ficha de huéspedes', detalle: () => 'Quién vuelve, cuánto gastó y su próxima reserva; descargable en planilla.', href: '/business/huespedes' },
  { code: 'reportes_ocupacion', nombre: 'Ocupación e ingresos', detalle: () => 'Porcentaje vendido, tarifa promedio, ingresos por cabaña y lo vendido para el próximo mes.', href: '/business/estadisticas' },
  { code: 'mensajes', nombre: 'Mensajes listos por WhatsApp', detalle: () => 'Recordatorio de llegada, pedido de opinión e invitación a volver, con un toque.', href: '/business/reservas' },
  { code: 'multi', nombre: 'Varios alojamientos', detalle: (p) => `Hasta ${p.max_establishments} alojamientos en un solo panel.` },
  { code: 'vitrina', nombre: 'Primero en la página de inicio', detalle: () => 'Tu alojamiento entre los primeros que ve cada visitante.' },
  { code: 'publicidad_redes', nombre: 'Publicidad en redes de RentalMundo', detalle: () => 'Tu alojamiento sale en las campañas que RentalMundo pauta en Instagram y Facebook, con tus fotos y videos.' },
  { code: 'soporte_prioritario', nombre: 'Soporte prioritario por WhatsApp', detalle: () => 'Te respondemos primero, con una persona que conoce tu cuenta.' },
]

/** Lo que incluye un plan, en orden. */
export const incluidos = (p: Plan) => BENEFICIOS.filter((b) => p.features.includes(b.code))

/** Lo que suma el plan `a` respecto del plan `de` (funciones nuevas y más fotos). */
export function suma(de: Plan, a: Plan) {
  const nuevos = BENEFICIOS.filter((b) => a.features.includes(b.code) && !de.features.includes(b.code))
  const masFotos = de.max_photos != null && (a.max_photos == null || a.max_photos > de.max_photos) && de.features.includes('fotos')
  const masVideos = de.features.includes('videos') && a.features.includes('videos') && (a.max_videos ?? 0) > (de.max_videos ?? 0)
  const video = BENEFICIOS.find((b) => b.code === 'videos')!
  return [...(masFotos ? [{ ...BENEFICIOS[0], nombre: 'Más fotos' }] : []), ...(masVideos ? [{ ...video, nombre: 'Más videos' }] : []), ...nuevos]
}
