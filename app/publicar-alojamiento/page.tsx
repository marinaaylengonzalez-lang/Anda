import type { Metadata } from 'next'
import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Escenas from '@/components/Escenas'
import Planes from '@/components/Planes'
import Calculadora from '@/components/Calculadora'
import { Simbolos, Flotantes } from '@/components/Dibujos'
import { supabaseServidor } from '@/lib/supabase'
import { getCambio, getPlanes, planQueIncluye, precioArs } from '@/lib/datos'
import { ars } from '@/lib/formato'

export const metadata: Metadata = {
  title: 'Publicá tu alojamiento sin comisiones',
  description: 'Sumá tu hotel, cabaña o departamento a ANDÁ. Plan mensual fijo, cero comisiones por reserva. Empezás gratis.',
  alternates: { canonical: '/publicar-alojamiento' },
}

const HERRAMIENTAS = [
  { n: 'Botón de WhatsApp directo', f: 'whatsapp', p: 'El viajero toca un botón y te llega un WhatsApp con el nombre de tu alojamiento, las fechas y la cantidad de personas ya escritos.', e: 'Respondés desde tu celular como siempre.' },
  { n: 'Tus fotos', f: 'fotos', p: 'Subís las fotos de tu alojamiento desde el celular y elegís cuál va de portada.', e: 'Una ficha con fotos reales recibe muchas más consultas.' },
  { n: 'Gestor de reservas y calendario', f: 'reservas', p: 'Todas tus reservas en un solo calendario, entren por ANDÁ, por WhatsApp o por teléfono. El sistema no te deja vender dos veces la misma habitación.', e: 'Chau cuaderno y planilla: ves qué está libre, quién llega mañana y quién debe saldo.' },
  { n: 'Solicitudes de reserva online', f: 'reservas_online', p: 'El viajero elige habitación y fechas desde tu ficha y vos confirmás con un toque.', e: 'Te llega solo lo que está disponible.' },
  { n: 'Opiniones de huéspedes', f: 'responder_resenas', p: 'Solo opina quien se alojó de verdad, después de su estadía. Vos respondés cada opinión desde tu panel.', e: 'Tu respuesta queda publicada debajo, a la vista de los próximos viajeros.' },
  { n: 'Ficha de huéspedes', f: 'crm', p: 'Cada huésped queda guardado con sus estadías, preferencias y notas.', e: 'Podés avisarle tus promos si te dio permiso.' },
  { n: 'Portal digital del huésped', f: 'portal_huesped', p: 'Un enlace con su reserva, la clave del Wi-Fi, horarios, reglamento y un botón para pedir servicios.', e: 'Menos preguntas repetidas por WhatsApp.' },
  { n: 'Limpieza, equipo y caja', f: 'finanzas', p: 'Tareas de limpieza al hacer check-out, permisos por empleado, ingresos, gastos y cierre de caja.', e: 'Es una herramienta de control, no un sistema contable.' },
  { n: 'Conexión con Booking, Airbnb y otros', f: 'canales', p: 'Un solo calendario para todos tus canales: lo que se reserva en Booking o Airbnb se bloquea en ANDÁ y lo que se reserva en ANDÁ se bloquea allá.', e: 'Te olvidás de las dobles ventas y de actualizar cada calendario a mano.' },
  { n: 'Tarifas, temporadas y promociones', f: 'tarifas', p: 'Tarifas no reembolsables o con desayuno, precios de temporada, estadía mínima, descuentos por estadía larga, reserva anticipada y último minuto, y el descuento ANDÁ que te hace aparecer antes.', e: 'Las mismas herramientas de precios que usás en Booking, sin pagar comisión.' },
  { n: 'Varios alojamientos', f: 'multi', p: 'Hasta 10 alojamientos con distinta dirección en un solo panel, con calendario combinado y una sola bandeja de mensajes.', e: 'Te sale menos que pagar un plan por cada uno.' },
  { n: 'Herramientas para cadenas', f: 'tarifas_en_bloque', p: 'Cambiás tarifas y bloqueos de todos a la vez y comparás ocupación e ingresos entre alojamientos.', e: 'Incluye una página de tu marca en ANDÁ.' },
]

const escena = (bg: string, fg: string, ac: string) => ({ ['--bg-e' as string]: bg, ['--fg-e' as string]: fg, ['--ac-e' as string]: ac })

export default async function PublicarAlojamiento() {
  const sb = await supabaseServidor()
  const [planes, cambio] = await Promise.all([getPlanes(sb), getCambio(sb)])
  const pagos = planes.filter((p) => precioArs(p, cambio) > 0)
  const base = planQueIncluye(planes, 'reservas')

  return (
    <>
      <Simbolos />
      <Escenas />
      <Encabezado flotante />
      <main>
        <section className="escena" data-bg="#25332F" data-fg="#F4F6F5" style={escena('#25332F', '#F4F6F5', '#2F4540')} aria-labelledby="t1">
          <div className="escenario">
            <p className="gigante" aria-hidden="true" style={{ ['--gs' as string]: 'clamp(8rem,34vw,30rem)' }} data-v="0.18">0%</p>
            <div className="objeto tarjeta" style={{ ['--ow' as string]: '440px', width: 'min(90vw,440px)', background: 'var(--gris)', boxShadow: '0 40px 70px rgba(0,0,0,.45)' }}>
              <h2 style={{ fontSize: 17 }}>Un mes con 20 reservas</h2>
              <p className="chica" style={{ margin: '4px 0 14px' }}>Ejemplo ilustrativo con $5.000.000 de facturación</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={{ background: '#F3E2DC', borderRadius: 18, padding: 14 }}><small style={{ fontWeight: 600 }}>Comisión del 15%</small><strong style={{ display: 'block', fontSize: 'clamp(21px,5.6vw,30px)', fontWeight: 900, whiteSpace: 'nowrap' }}>$750.000</strong></div>
                <div style={{ background: '#D9F1EA', borderRadius: 18, padding: 14 }}><small style={{ fontWeight: 600 }}>ANDÁ, plan {base?.name ?? 'Reservá'}</small><strong style={{ display: 'block', fontSize: 'clamp(21px,5.6vw,30px)', fontWeight: 900, whiteSpace: 'nowrap' }}>{base ? ars(precioArs(base, cambio)) : ''}</strong></div>
              </div>
              <p style={{ display: 'flex', justifyContent: 'space-between', margin: '12px 0 0' }}><span>Comisión de ANDÁ por esas 20 reservas</span><b style={{ color: 'var(--exito)' }}>$0</b></p>
            </div>
            <Flotantes lista={[{ top: '8%', left: '8%', w: 120, c: '#2E7C6C', v: 0.5, tipo: 'hoja' }, { top: '6%', right: '10%', w: 66, v: 0.9, frente: true, tipo: 'mariposa' }]} />
          </div>
          <div className="info">
            <div>
              <h1 id="t1" className="titulo">Tus reservas son tuyas. Tus ingresos también.</h1>
              <p>Las grandes plataformas se quedan con alrededor del 15% de cada reserva. En ANDÁ pagás un plan mensual fijo y nada más por reservar.</p>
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
          <section className="banda banda-e" id="calculadora" data-bg="#F4F6F5" data-fg="#25332F" style={escena('#F4F6F5', '#25332F', '#43B99B')} aria-labelledby="t2">
            <div className="ancho">
              <div className="cabeza"><div><h2 id="t2" className="titulo">Calculá cuánto te queda con ANDÁ</h2><p>Poné tus números de un mes y compará la comisión que pagás hoy con un plan fijo.</p></div></div>
              <Calculadora planes={pagos.map((p) => ({ code: p.code, name: p.name, ars: precioArs(p, cambio) }))} inicial={base?.code ?? pagos[0].code} />
            </div>
          </section>
        )}

        <section className="banda banda-e" id="planes" data-bg="#FFFFFF" data-fg="#25332F" style={escena('#FFFFFF', '#25332F', '#43B99B')} aria-labelledby="t3">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t3" className="titulo">Un plan para cada etapa de tu alojamiento</h2><p>En todos los planes, la comisión por reserva es $0. Cambiás de plan o cancelás cuando quieras; si un pago no entra, se pausan solo las funciones pagas y tus datos no se borran.</p></div></div>
            <Planes planes={planes} cambio={cambio} />
          </div>
        </section>

        <section className="banda banda-e" id="herramientas" data-bg="#F4F6F5" data-fg="#25332F" style={escena('#F4F6F5', '#25332F', '#43B99B')} aria-labelledby="t4">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t4" className="titulo">Para qué te sirve cada herramienta</h2><p>Tocá cada una para ver qué resuelve en el día a día y desde qué plan la tenés.</p></div></div>
            <div className="dos">{HERRAMIENTAS.map((h) => (
              <details key={h.n} className="caja"><summary><span>{h.n}</span><span className="sello dir">Desde {planQueIncluye(planes, h.f)?.name ?? '—'}</span></summary>
                <div><p style={{ margin: '0 0 6px' }}>{h.p}</p><p className="chica" style={{ margin: 0 }}>{h.e}</p></div></details>
            ))}</div>
          </div>
        </section>

        <section className="banda banda-e" id="descuento-anda" data-bg="#F4F6F5" data-fg="#25332F" style={escena('#F4F6F5', '#25332F', '#E3A65A')} aria-labelledby="tda">
          <div className="ancho dos" style={{ alignItems: 'center' }}>
            <div>
              <h2 id="tda" className="titulo">Ofrecé un descuento ANDÁ y aparecé primero</h2>
              <p>Elegís un porcentaje exclusivo para viajeros con cuenta ANDÁ y cuántas reservas por mes lo usan. A cambio, tu alojamiento:</p>
              <ul>
                <li>sale antes en el buscador, apenas después de los destacados;</li>
                <li>lleva el sello <b>“% menos con cuenta ANDÁ”</b> en su tarjeta y en su ficha;</li>
                <li>entra en las campañas y publicaciones de ANDÁ para viajeros.</li>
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

        <section className="banda banda-e" data-bg="#153A37" data-fg="#F4F6F5" style={escena('#153A37', '#F4F6F5', '#43B99B')} aria-labelledby="t5">
          <div className="ancho" style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ maxWidth: 700 }}><h2 id="t5" className="titulo">ANDÁ Founding Hotels</h2>
              <p>Los primeros alojamientos en ANDÁ van a formar parte de una nueva forma de gestionar las reservas en Argentina. Registrate gratis y te contamos las condiciones del programa de lanzamiento.</p></div>
            <Link className="btn" href="/registro-establecimiento">Registrar mi alojamiento</Link>
          </div>
        </section>
      </main>
      <Pie />
    </>
  )
}
