import Link from 'next/link'
import InstalarApp from '@/components/InstalarApp'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { ars, enlaceWhatsApp, ESTADOS, fecha, hoyAR, noches, sumarDias } from '@/lib/formato'

type Res = { id: string; code: string; check_in: string; check_out: string; status: string; total_ars: number | null; adults: number; children: number; guests: { full_name: string; phone: string | null } | null; rooms: { name: string; type_name: string } | null; saldo?: number }

const TOMADAS = ['sena_pendiente', 'confirmada', 'parcialmente_pagada', 'pagada', 'check_in', 'finalizada']

export default async function Inicio() {
  const { sb, est, plan, tiene } = await contextoNegocio()
  if (!est) return null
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
  let llegadas: Res[] = [], pendientes: Res[] = [], entranHoy: Res[] = [], salenHoy: Res[] = []
  if (tiene('reservas')) {
    const [{ data: mes }, { data: prox }, { data: pend }, { data: salen }, { count: habitaciones }, { data: pagos }] = await Promise.all([
      sb.from('reservations').select('check_in, check_out, status, created_at').eq('establishment_id', est.id).lt('check_in', finMes).gt('check_out', inicioMes).neq('status', 'cancelada'),
      sb.from('reservations').select('id, code, check_in, check_out, status, total_ars, adults, children, guests(full_name, phone), rooms(name, type_name)').eq('establishment_id', est.id).gte('check_in', hoy).lte('check_in', sumarDias(hoy, 7)).in('status', TOMADAS).order('check_in').limit(20),
      sb.from('reservations').select('id, code, check_in, check_out, status, total_ars, adults, children, guests(full_name, phone), rooms(name, type_name)').eq('establishment_id', est.id).in('status', ['pendiente', 'sena_pendiente']).order('created_at', { ascending: false }).limit(10),
      sb.from('reservations').select('id, code, check_in, check_out, status, total_ars, adults, children, guests(full_name, phone), rooms(name, type_name)').eq('establishment_id', est.id).eq('check_out', hoy).in('status', TOMADAS),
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
    const salidas = (mes ?? []).filter((r) => r.check_out >= hoy && r.check_out <= sumarDias(hoy, 7) && TOMADAS.includes(r.status)).length
    kpis = [
      { t: 'Reservas del mes', v: String(tomadasMes.length) },
      { t: 'Ocupación del mes', v: habitaciones ? `${ocupacion}%` : '—' },
      { t: 'Cobrado este mes', v: ars(cobrado) },
      { t: 'Salidas en 7 días', v: String(salidas) },
    ]
    // Saldo por cobrar de cada llegada (total menos lo ya registrado)
    const proximas = (prox ?? []) as unknown as Res[]
    const ids = proximas.map((r) => r.id)
    const { data: cobros } = ids.length ? await sb.from('reservation_payments').select('reservation_id, amount_ars').in('reservation_id', ids) : { data: [] }
    for (const r of proximas) {
      const pagado = (cobros ?? []).filter((c) => c.reservation_id === r.id).reduce((t, c) => t + Number(c.amount_ars), 0)
      r.saldo = r.total_ars != null ? Math.max(Number(r.total_ars) - pagado, 0) : undefined
    }
    entranHoy = proximas.filter((r) => r.check_in === hoy)
    llegadas = proximas.filter((r) => r.check_in > hoy)
    salenHoy = (salen ?? []) as unknown as Res[]
    pendientes = (pend ?? []) as unknown as Res[]
  }

  const planes = await getPlanes(sb)
  const conReservas = planQueIncluye(planes, 'reservas')
  const fila = (r: Res, extra?: React.ReactNode) => (
    <li key={r.id} className="fila-hoy">
      <span><strong>{r.guests?.full_name ?? 'Huésped'}</strong>
        <span className="chica" style={{ display: 'block' }}>{r.rooms?.type_name ?? r.rooms?.name}{r.rooms?.name && r.rooms.type_name !== r.rooms.name ? ` (${r.rooms.name})` : ''} · {fecha(r.check_in)} al {fecha(r.check_out)} · {r.adults + r.children} pers.</span>
        {extra}</span>
      <span style={{ display: 'grid', gap: 6, justifyItems: 'end' }}>
        <span className={`estado-res ${r.status}`}>{ESTADOS[r.status]}</span>
        {r.guests?.phone && <a className="chica" href={enlaceWhatsApp(r.guests.phone, `Hola ${r.guests.full_name.split(' ')[0]}! Te escribimos de ${est.name}.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
      </span>
    </li>
  )
  const saldo = (r: Res) => (r.saldo ? <span className="chica" style={{ display: 'block', color: 'var(--error)', fontWeight: 600 }}>Falta cobrar {ars(r.saldo)}</span> : r.saldo === 0 ? <span className="chica" style={{ display: 'block', color: 'var(--exito)', fontWeight: 600 }}>Pagada</span> : null)
  const bloque = (titulo: string, filas: Res[], vacio: string, extra?: (r: Res) => React.ReactNode, link?: [string, string]) => (
    <section className="tarjeta" style={{ display: 'grid', gap: 12, alignContent: 'start' }} aria-label={titulo}>
      <h2 className="subtitulo" style={{ fontSize: 20, display: 'flex', justifyContent: 'space-between', gap: 8 }}>{titulo}<span className="cuenta-hoy">{filas.length}</span></h2>
      {filas.length === 0 ? <p className="chica" style={{ margin: 0 }}>{vacio}</p> : <ul className="lista-hoy">{filas.map((r) => fila(r, extra?.(r)))}</ul>}
      {link && <Link href={link[0]} className="chica">{link[1]}</Link>}
    </section>
  )
  const fichaIncompleta = pasos.some((p) => !p.ok)
  const checklist = fichaIncompleta && (
    <section className="tarjeta" style={{ display: 'grid', gap: 10 }}>
      <h2 className="subtitulo" style={{ fontSize: 20 }}>Completá tu ficha para que te encuentren</h2>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
        {pasos.map((p) => <li key={p.t}><span className={p.ok ? 'si' : 'no'} aria-hidden="true">{p.ok ? '✓' : '○'}</span> {p.t}{p.ok ? '' : ' (pendiente)'}</li>)}
      </ul>
      <Link className="btn chico" href="/business/alojamiento" style={{ justifySelf: 'start' }}>Completar ficha</Link>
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
      {est.status === 'suspendido' && <p className="aviso error" role="alert">Tu alojamiento está suspendido y no aparece en el buscador. Revisá <Link href="/business/denuncias">Denuncias</Link> o escribinos.</p>}

      {est.status !== 'publicado' && checklist}

      {tiene('reservas') ? (
        <>
          <div className="hoy">
            {bloque('Solicitudes por responder', pendientes, 'No tenés solicitudes pendientes. ¡Al día!', undefined, ['/business/reservas?ver=pendientes', 'Responder solicitudes'])}
            {bloque('Entran hoy', entranHoy, 'Hoy no entra nadie.', saldo)}
            {bloque('Salen hoy', salenHoy, 'Hoy no sale nadie.')}
          </div>
          {bloque('Próximas llegadas (7 días)', llegadas, 'No hay llegadas en los próximos 7 días.', saldo, ['/business/reservas', 'Ver todas las reservas'])}
          <section aria-labelledby="t-mes" style={{ display: 'grid', gap: 12 }}>
            <h2 id="t-mes" className="subtitulo" style={{ fontSize: 20 }}>Este mes</h2>
            <div className="kpis">{kpis.map((k) => <div className="kpi" key={k.t}><span>{k.t}</span><strong>{k.v}</strong></div>)}</div>
            {tiene('estadisticas_basicas') && <Link className="chica" href="/business/estadisticas">Ver estadísticas completas</Link>}
          </section>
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
