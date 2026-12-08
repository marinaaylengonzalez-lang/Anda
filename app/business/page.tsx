import Link from 'next/link'
import InstalarApp from '@/components/InstalarApp'
import ListaDia from '@/components/ListaDia'
import AvisosCelular from '@/components/AvisosCelular'
import { clavePublicaPush } from '@/lib/push'
import { veIngresos } from '@/lib/roles'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { plata, hoyAR, noches, sumarDias } from '@/lib/formato'
import { movimientosDelDia, TOMADAS } from '@/lib/operacion'

export default async function Inicio() {
  const { sb, est, plan, tiene, rol } = await contextoNegocio()
  if (!est) return null
  const ars = plata(est.moneda) // precios en la moneda del alojamiento (pesos o reales)
  const hoy = hoyAR()
  const inicioMes = hoy.slice(0, 8) + '01'
  const [y, m] = inicioMes.split('-').map(Number)
  const finMes = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10) // primer día del mes siguiente
  const diasMes = noches(inicioMes, finMes)

  const { data: ficha } = await sb.from('establishments').select('description, type_code, province_id, city, whatsapp, cover_url').eq('id', est.id).single()
  const pasos = [
    { ok: !!ficha?.type_code && !!ficha?.province_id && !!ficha?.city, t: 'Tipo, provincia y ciudad' },
    { ok: (ficha?.description?.length ?? 0) >= 40, t: 'Descripción (al menos 40 caracteres)' },
    { ok: !!ficha?.whatsapp, t: 'Número de WhatsApp' },
    { ok: !!ficha?.cover_url, t: 'Foto de portada' },
    { ok: est.status === 'publicado', t: 'Publicar el alojamiento' },
  ]

  let kpis: { t: string; v: string }[] = []
  const dia = tiene('reservas') ? await movimientosDelDia(sb, est.id) : null
  if (dia && veIngresos(rol)) {
    const [{ data: mes }, { count: habitaciones }, { data: pagos }] = await Promise.all([
      sb.from('reservations').select('check_in, check_out, status').eq('establishment_id', est.id).lt('check_in', finMes).gt('check_out', inicioMes).neq('status', 'cancelada'),
      sb.from('rooms').select('id', { count: 'exact', head: true }).eq('establishment_id', est.id).eq('active', true),
      sb.from('reservation_payments').select('amount_ars, reservations!inner(establishment_id)').eq('reservations.establishment_id', est.id).gte('paid_on', inicioMes).lt('paid_on', finMes),
    ])
    const tomadasMes = (mes ?? []).filter((r) => TOMADAS.includes(r.status))
    const nochesVendidas = tomadasMes.reduce((s, r) => {
      const a = r.check_in > inicioMes ? r.check_in : inicioMes
      const b = r.check_out < finMes ? r.check_out : finMes
      return s + Math.max(noches(a, b), 0)
    }, 0)
    const ocupacion = habitaciones ? Math.round((nochesVendidas / (habitaciones * diasMes)) * 100) : 0
    const cobrado = (pagos ?? []).reduce((s, p) => s + Number(p.amount_ars), 0)
    const salidas = tomadasMes.filter((r) => r.check_out >= hoy && r.check_out <= sumarDias(hoy, 7)).length
    kpis = [
      { t: 'Reservas del mes', v: String(tomadasMes.length) },
      { t: 'Ocupación del mes', v: habitaciones ? `${ocupacion}%` : '—' },
      { t: 'Cobrado este mes', v: ars(cobrado) },
      { t: 'Salidas en 7 días', v: String(salidas) },
    ]
  }

  const planes = await getPlanes(sb)
  const conReservas = planQueIncluye(planes, 'reservas')
  const fichaIncompleta = pasos.some((p) => !p.ok)
  const checklist = fichaIncompleta && (
    <section className="tarjeta" style={{ display: 'grid', gap: 10 }}>
      <h2 className="subtitulo" style={{ fontSize: 20 }}>Completá tu ficha para que te encuentren</h2>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
        {pasos.map((p) => <li key={p.t}><span className={p.ok ? 'si' : 'no'} aria-hidden="true">{p.ok ? '✓' : '○'}</span> {p.t}{p.ok ? '' : ' (pendiente)'}</li>)}
      </ul>
      <Link className="btn chico" href="/business/alojamiento" style={{ justifySelf: 'start' }}>Completar ficha</Link>
      <p className="chica" style={{ margin: 0 }}>O pedíselo al <strong>Asistente</strong> (botón abajo a la derecha): «completá mi ficha», «¿por qué no aparezco?».</p>
    </section>
  )

  return (
    <>
      <header>
        <div><p className="chica" style={{ margin: 0, textTransform: 'capitalize' }}>{new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(hoy + 'T00:00:00Z'))}</p><h1>{est.name}</h1></div>
        {tiene('reservas') && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Link className="btn linea chico" href="/business/calendario#bloquear">Bloquear fechas</Link>
          <Link className="btn chico" href="/business/reservas/nueva">+ Cargar reserva</Link>
        </div>}
      </header>
      <InstalarApp />
      {dia && <AvisosCelular clave={clavePublicaPush()} />}
      {est.status === 'suspendido' && <p className="aviso error" role="alert">Tu alojamiento está suspendido y no aparece en el buscador. Revisá <Link href="/business/denuncias">Denuncias</Link> o escribinos.</p>}

      {est.status !== 'publicado' && checklist}

      {dia ? (
        <>
          <div className="hoy">
            <ListaDia moneda={est.moneda} titulo="Solicitudes por responder" filas={dia.pendientes} vacio="No tenés solicitudes pendientes. ¡Al día!" alojamiento={est.name} enlace={['/business/reservas?ver=pendientes', 'Responder solicitudes']} />
            <ListaDia moneda={est.moneda} titulo="Entran hoy" filas={dia.entranHoy} vacio="Hoy no entra nadie." alojamiento={est.name} accion="llego" />
            <ListaDia moneda={est.moneda} titulo="Salen hoy" filas={dia.salenHoy} vacio="Hoy no sale nadie." alojamiento={est.name} accion="se-fue" enlace={['/business/limpieza', 'Ver la limpieza del día']} />
          </div>
          <ListaDia moneda={est.moneda} titulo="Próximas llegadas (7 días)" filas={dia.llegadas} vacio="No hay llegadas en los próximos 7 días." alojamiento={est.name} accion="saldo" enlace={['/business/reservas', 'Ver todas las reservas']} />
          {veIngresos(rol) && <section aria-labelledby="t-mes" style={{ display: 'grid', gap: 12 }}>
            <h2 id="t-mes" className="subtitulo" style={{ fontSize: 20 }}>Este mes</h2>
            <div className="kpis">{kpis.map((k) => <div className="kpi" key={k.t}><span>{k.t}</span><strong>{k.v}</strong></div>)}</div>
            {tiene('estadisticas_basicas') && <Link className="chica" href="/business/estadisticas">Ver estadísticas completas</Link>}
          </section>}
        </>
      ) : (
        <div className="bloqueado">
          <h2 className="subtitulo">Gestioná tus reservas desde acá</h2>
          <p style={{ margin: 0, maxWidth: '60ch' }}>Con el plan {conReservas?.name ?? 'de reservas'} ves cada mañana quién entra, quién sale, qué solicitudes responder y cuánto falta cobrar, además del calendario y las reservas online.</p>
          <Link className="btn" href="/business/plan">Ver planes</Link>
        </div>
      )}

      {est.status === 'publicado' && checklist}
    </>
  )
}
