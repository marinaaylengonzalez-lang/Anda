import type { Metadata } from 'next'
import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Escenas from '@/components/Escenas'
import Planes from '@/components/Planes'
import Calculadora from '@/components/Calculadora'
import { supabaseServidor } from '@/lib/supabase'
import { getCambio, getPlanes, planQueIncluye, precioArs } from '@/lib/datos'
import { ars } from '@/lib/formato'
import JsonLd from '@/components/JsonLd'
import { MARCA, OG_IMAGEN } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Publicá tu alojamiento sin comisiones',
  description: 'Sumá tu hotel, cabaña o departamento a RentalMundo. Plan mensual fijo, cero comisiones por reserva. Empezás gratis.',
  alternates: { canonical: '/publicar-alojamiento' },
  openGraph: { title: 'Publicá tu alojamiento sin comisiones · RentalMundo', description: 'Sumá tu hotel, cabaña o departamento a RentalMundo. Plan mensual fijo, cero comisiones por reserva. Empezás gratis.', url: '/publicar-alojamiento', type: 'website', siteName: MARCA, locale: 'es_AR', images: [OG_IMAGEN] },
}

const HERRAMIENTAS = [
  { n: 'Botón de WhatsApp directo', f: 'whatsapp', p: 'El viajero toca un botón y te llega un WhatsApp con el nombre de tu alojamiento, las fechas y la cantidad de personas ya escritos.', e: 'Respondés desde tu celular como siempre.' },
  { n: 'Tus fotos', f: 'fotos', p: 'Subís las fotos de tu alojamiento desde el celular y elegís cuál va de portada.', e: 'Una ficha con fotos reales recibe muchas más consultas.' },
  { n: 'Gestor de reservas y calendario', f: 'reservas', p: 'Todas tus reservas en un solo calendario, entren por RentalMundo, por WhatsApp o por teléfono. El sistema no te deja vender dos veces la misma habitación.', e: 'Chau cuaderno y planilla: ves qué está libre, quién llega mañana y quién debe saldo.' },
  { n: 'Solicitudes de reserva online', f: 'reservas_online', p: 'El viajero elige habitación y fechas desde tu ficha y vos confirmás con un toque.', e: 'Te llega solo lo que está disponible.' },
  { n: 'Opiniones de huéspedes', f: 'responder_resenas', p: 'Solo opina quien se alojó de verdad, después de su estadía. Vos respondés cada opinión desde tu panel.', e: 'Tu respuesta queda publicada debajo, a la vista de los próximos viajeros.' },
  { n: 'Visibilidad que crece con tu plan', f: 'verificado', p: 'Cada plan te sube un escalón en los resultados. Con Conectá sumás la insignia Verificado y con Gestioná el sello Destacado, arriba de todo en tu ciudad.', e: 'Ofrecer el descuento RentalMundo te sube un escalón más, en cualquier plan con reservas.' },
  { n: 'Estadísticas de tu ficha', f: 'estadisticas_basicas', p: 'Cuántos viajeros visitan tu ficha, cuántos te escriben por WhatsApp, cuántos entran a tu web y en qué lugar aparecés en tu ciudad.', e: 'Sabés si tus fotos y tu precio están funcionando.' },
  { n: 'Seña con tu Mercado Pago', f: 'cobro_mp', p: 'Aceptás la solicitud y el viajero paga la seña online. La plata entra directo en tu cuenta de Mercado Pago y la reserva se marca sola.', e: 'Sin comprobantes por WhatsApp ni comisiones nuestras.' },
  { n: 'Videos tipo reel', f: 'videos', p: 'Videos verticales en tu ficha, como los de Instagram: la pileta, el desayuno, la vista al despertar. El viajero los mira antes de reservar.', e: 'Muy pocos alojamientos los tienen, y se nota.' },
  { n: 'Publicidad en nuestras redes', f: 'publicidad_redes', p: 'Tu alojamiento sale en las campañas que RentalMundo pauta en Instagram y Facebook, con tus fotos y videos y un enlace directo a tu ficha.', e: 'Es publicidad que no tenés que pagar aparte.' },
  { n: 'Ficha de huéspedes', f: 'crm', p: 'Cada huésped una sola vez, con todas sus estadías, noches, cuánto gastó y si ya tiene otra reserva.', e: 'Sabés quién vuelve y le escribís por WhatsApp con un toque.' },
  { n: 'Ocupación e ingresos', f: 'reportes_ocupacion', p: 'Qué porcentaje vendiste, tarifa promedio por noche, cuánto te deja cada tipo de habitación, de dónde vienen tus reservas y cuánto tenés vendido para el próximo mes.', e: 'Los números de tu negocio sin armar una planilla.' },
  { n: 'Mensajes listos por WhatsApp', f: 'mensajes', p: 'Recordatorio de llegada con horario y dirección, pedido de opinión al irse e invitación a volver, escritos con los datos de cada reserva.', e: 'Un toque y sale desde tu WhatsApp.' },
  { n: 'Conexión con Booking, Airbnb y otros', f: 'canales', p: 'Un solo calendario para todos tus canales: lo que se reserva en Booking o Airbnb se bloquea en RentalMundo y lo que se reserva en RentalMundo se bloquea allá.', e: 'Te olvidás de las dobles ventas y de actualizar cada calendario a mano.' },
  { n: 'Tarifas, temporadas y promociones', f: 'tarifas', p: 'Tarifas no reembolsables o con desayuno, precios de temporada, estadía mínima, descuentos por estadía larga, reserva anticipada y último minuto, y el descuento RentalMundo que te hace aparecer antes.', e: 'Las mismas herramientas de precios que usás en Booking, sin pagar comisión.' },
  { n: 'Varios alojamientos', f: 'multi', p: 'Hasta 10 alojamientos con distinta dirección, cada uno con su ficha, y pasás de uno a otro desde el mismo panel.', e: 'Te sale menos que pagar un plan por cada uno, y aparecés primero en los resultados.' },
]

const escena = (bg: string, fg: string, ac: string) => ({ ['--bg-e' as string]: bg, ['--fg-e' as string]: fg, ['--ac-e' as string]: ac })

export default async function PublicarAlojamiento() {
  const sb = await supabaseServidor()
  const [planes, cambio] = await Promise.all([getPlanes(sb), getCambio(sb)])
  const pagos = planes.filter((p) => precioArs(p, cambio) > 0)
  const base = planQueIncluye(planes, 'reservas')
  // Preguntas frecuentes: se muestran en la página y van como FAQPage para buscadores y asistentes de IA
  const listaPlanes = planes.map((p) => `${p.name} ${precioArs(p, cambio) > 0 ? `${ars(precioArs(p, cambio))} por mes` : 'gratis'}`).join(', ')
  const faq: [string, string][] = [
    ['¿RentalMundo cobra comisión por reserva?', 'No. RentalMundo no cobra comisión por reserva en ningún plan. El alojamiento paga un plan mensual fijo en pesos y se queda con el 100% de lo que paga el huésped.'],
    ['¿Cuánto cuesta publicar mi alojamiento?', `Hay un plan gratis para siempre y planes pagos con más herramientas y más visibilidad: ${listaPlanes}. Cambiás o cancelás cuando quieras.`],
    ['¿Se conecta con Booking y Airbnb?', `Sí, desde el plan ${base?.name ?? 'Reservá'}. Cada habitación o cabaña tiene un enlace de calendario (iCal) que pegás en Booking, Airbnb o Expedia, y pegás el de ellos en RentalMundo: lo que se reserva en un lado se bloquea en el otro.`],
    ['¿Cómo me pagan los huéspedes?', 'El huésped le paga directo al alojamiento, por el medio que acuerden (transferencia, efectivo, tarjeta). RentalMundo no cobra ni retiene el dinero de las reservas.'],
    ['¿Quién hace la factura?', 'La factura la emite el alojamiento. Cada reserva muestra el desglose del alojamiento, la limpieza y el IVA, según si tus precios incluyen IVA, lo suman aparte o no aplica.'],
    ['¿Puedo manejar todo desde el celular?', 'Sí. El panel funciona en el celular y se puede instalar como app: ves quién entra y sale hoy, cargás reservas en dos pasos y manejás el calendario con el dedo.'],
    ['¿Puedo probarlo antes de pagar?', `Sí. Empezás gratis y podés probar el plan ${base?.name ?? 'Reservá'} 30 días sin costo.`],
  ]

  return (
    <>
      <Escenas />
      <Encabezado flotante />
      <main id="contenido" tabIndex={-1}>
        <section className="escena" data-bg="#073B68" data-fg="#F5F9FC" style={escena('#073B68', '#F5F9FC', '#105A99')} aria-labelledby="t1">
          <div className="escenario">
            <p className="gigante" aria-hidden="true" style={{ ['--gs' as string]: 'clamp(8rem,34vw,30rem)' }} data-v="0.18">0%</p>
            <div className="objeto tarjeta" style={{ ['--ow' as string]: '440px', width: 'min(90vw,440px)', background: 'var(--gris)', boxShadow: '0 40px 70px rgba(0,0,0,.45)' }}>
              <h2 style={{ fontSize: 17 }}>Un mes con 20 reservas</h2>
              <p className="chica" style={{ margin: '4px 0 14px' }}>Ejemplo ilustrativo con $5.000.000 de facturación</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={{ background: '#F3E2DC', borderRadius: 12, padding: 14 }}><small style={{ fontWeight: 600 }}>Comisión del 15%</small><strong style={{ display: 'block', fontSize: 'clamp(21px,5.6vw,30px)', fontWeight: 900, whiteSpace: 'nowrap' }}>$750.000</strong></div>
                <div style={{ background: '#E3F1FA', borderRadius: 12, padding: 14 }}><small style={{ fontWeight: 600 }}>RentalMundo, plan {base?.name ?? 'Reservá'}</small><strong style={{ display: 'block', fontSize: 'clamp(21px,5.6vw,30px)', fontWeight: 900, whiteSpace: 'nowrap' }}>{base ? ars(precioArs(base, cambio)) : ''}</strong></div>
              </div>
              <p style={{ display: 'flex', justifyContent: 'space-between', margin: '12px 0 0' }}><span>Comisión de RentalMundo por esas 20 reservas</span><b style={{ color: 'var(--exito)' }}>$0</b></p>
            </div>
          </div>
          <div className="info">
            <div>
              <h1 id="t1" className="titulo">Tus reservas son tuyas. Tus ingresos también.</h1>
              <p>Las grandes plataformas se quedan con alrededor del 15% de cada reserva. En RentalMundo pagás un plan mensual fijo y nada más por reservar.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 22 }}>
                <Link className="btn ambar" href="/registro-establecimiento">Que aparezca mi alojamiento gratis</Link>
                <Link className="btn linea" href="#planes">Ver planes</Link>
              </div>
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.1em', display: 'grid', gap: 10 }}>
              <li><b>Cero comisiones, siempre.</b> Sin porcentaje sobre ventas, sin cargo por noche ni por huésped.</li>
              <li><b>Contacto directo con el viajero.</b> El cliente queda en tu agenda, no en la de un intermediario.</li>
              <li><b>Precio fijo en pesos.</b> Sabés desde el primer día cuánto pagás por mes.</li>
              <li><b>Empezás gratis.</b> Subís de plan cuando lo necesitás y cancelás cuando quieras.</li>
            </ul>
          </div>
        </section>

        {pagos.length > 0 && (
          <section className="banda banda-e" id="calculadora" data-bg="#F5F9FC" data-fg="#183247" style={escena('#F5F9FC', '#183247', '#0877B8')} aria-labelledby="t2">
            <div className="ancho">
              <div className="cabeza"><div><h2 id="t2" className="titulo">Calculá cuánto te queda con RentalMundo</h2><p>Poné tus números de un mes y compará la comisión que pagás hoy con un plan fijo.</p></div></div>
              <Calculadora planes={pagos.map((p) => ({ code: p.code, name: p.name, ars: precioArs(p, cambio) }))} inicial={base?.code ?? pagos[0].code} />
            </div>
          </section>
        )}

        <section className="banda banda-e" id="planes" data-bg="#FFFFFF" data-fg="#183247" style={escena('#FFFFFF', '#183247', '#0877B8')} aria-labelledby="t3">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t3" className="titulo">Un plan para cada etapa de tu alojamiento</h2><p>En todos los planes, la comisión por reserva es $0. Cambiás de plan o cancelás cuando quieras; si un pago no entra, se pausan solo las funciones pagas y tus datos no se borran.</p></div></div>
            <Planes planes={planes} cambio={cambio} />
          </div>
        </section>

        <section className="banda banda-e" id="herramientas" data-bg="#F5F9FC" data-fg="#183247" style={escena('#F5F9FC', '#183247', '#0877B8')} aria-labelledby="t4">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t4" className="titulo">Para qué te sirve cada herramienta</h2><p>Tocá cada una para ver qué resuelve en el día a día y desde qué plan la tenés.</p></div></div>
            <div className="dos">{HERRAMIENTAS.map((h) => (
              <details key={h.n} className="caja"><summary><span>{h.n}</span><span className="sello dir">Desde {planQueIncluye(planes, h.f)?.name ?? '—'}</span></summary>
                <div><p style={{ margin: '0 0 6px' }}>{h.p}</p><p className="chica" style={{ margin: 0 }}>{h.e}</p></div></details>
            ))}</div>
          </div>
        </section>

        <section className="banda banda-e" id="descuento-anda" data-bg="#F5F9FC" data-fg="#183247" style={escena('#F5F9FC', '#183247', '#FF8A00')} aria-labelledby="tda">
          <div className="ancho dos" style={{ alignItems: 'center' }}>
            <div>
              <h2 id="tda" className="titulo">Ofrecé un descuento RentalMundo y aparecé primero</h2>
              <p>Elegís un porcentaje exclusivo para viajeros con cuenta RentalMundo y cuántas reservas por mes lo usan. A cambio, tu alojamiento:</p>
              <ul>
                <li>sale antes en el buscador, apenas después de los destacados;</li>
                <li>lleva el sello <b>“% menos con cuenta RentalMundo”</b> en su tarjeta y en su ficha;</li>
                <li>entra en las campañas y publicaciones de RentalMundo para viajeros.</li>
              </ul>
              <p>Vos controlás el costo: con un cupo de 10 reservas por mes, el descuento se pausa solo cuando se completa. Y como no pagás comisión, aun con descuento te queda más que en una plataforma que cobra entre el 15 y el 20 %.</p>
            </div>
            <div className="tarjeta" style={{ display: 'grid', gap: 10 }}>
              <h3 className="subtitulo" style={{ fontSize: 20 }}>Además, como en Booking</h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>Tarifas no reembolsables, con desayuno o flexibles</li>
                <li>Precios de temporada y estadía mínima</li>
                <li>Promociones por estadía larga, reserva anticipada y último minuto</li>
                <li>Calendario sincronizado con Booking, Airbnb, Expedia y otros</li>
              </ul>
              <p className="chica" style={{ margin: 0 }}>Desde el plan Reservá.</p>
            </div>
          </div>
        </section>

        <section className="banda banda-e" id="preguntas" data-bg="#FFFFFF" data-fg="#183247" style={escena('#FFFFFF', '#183247', '#0877B8')} aria-labelledby="tfaq">
          <div className="ancho" style={{ display: 'grid', gap: 20, maxWidth: 860 }}>
            <h2 id="tfaq" className="titulo">Preguntas frecuentes</h2>
            <div className="faq">{faq.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}</div>
            <JsonLd datos={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })) }} />
          </div>
        </section>

        <section className="banda banda-e" data-bg="#073B68" data-fg="#F5F9FC" style={escena('#073B68', '#F5F9FC', '#0877B8')} aria-labelledby="t5">
          <div className="ancho" style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ maxWidth: 700 }}><h2 id="t5" className="titulo">RentalMundo Founding Hotels</h2>
              <p>Los primeros alojamientos en RentalMundo van a formar parte de una nueva forma de gestionar las reservas en Argentina. Registrate gratis y te contamos las condiciones del programa de lanzamiento.</p></div>
            <Link className="btn" href="/registro-establecimiento">Registrar mi alojamiento</Link>
          </div>
        </section>
      </main>
      <Pie />
    </>
  )
}
