import Link from 'next/link'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { ars, ESTADOS, fecha, hoyAR, noches, sumarDias } from '@/lib/formato'

type Res = { id: string; code: string; check_in: string; check_out: string; status: string; total_ars: number | null; adults: number; children: number; guests: { full_name: string } | null; rooms: { name: string } | null }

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
  let llegadas: Res[] = [], pendientes: Res[] = []
  if (tiene('reservas')) {
    const [{ data: mes }, { data: prox }, { data: pend }, { count: habitaciones }, { data: pagos }] = await Promise.all([
      sb.from('reservations').select('check_in, check_out, status, created_at').eq('establishment_id', est.id).lt('check_in', finMes).gt('check_out', inicioMes).neq('status', 'cancelada'),
      sb.from('reservations').select('id, code, check_in, check_out, status, total_ars, adults, children, guests(full_name), rooms(name)').eq('establishment_id', est.id).gte('check_in', hoy).lte('check_in', sumarDias(hoy, 7)).in('status', TOMADAS).order('check_in').limit(10),
      sb.from('reservations').select('id, code, check_in, check_out, status, total_ars, adults, children, guests(full_name), rooms(name)').eq('establishment_id', est.id).in('status', ['pendiente', 'sena_pendiente']).order('created_at', { ascending: false }).limit(10),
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
      { t: 'Solicitudes pendientes', v: String((pend ?? []).length) },
      { t: 'Llegadas en 7 días', v: String((prox ?? []).length) },
      { t: 'Salidas en 7 días', v: String(salidas) },
      { t: 'Habitaciones activas', v: String(habitaciones ?? 0) },
    ]
    llegadas = (prox ?? []) as unknown as Res[]
    pendientes = (pend ?? []) as unknown as Res[]
  }

  const planes = await getPlanes(sb)
  const conReservas = planQueIncluye(planes, 'reservas')
  const lista = (titulo: string, filas: Res[], vacio: string) => (
    <section className="tarjeta" style={{ display: 'grid', gap: 12 }}>
      <h2 className="subtitulo" style={{ fontSize: 22 }}>{titulo}</h2>
      {filas.length === 0 ? <p className="chica" style={{ margin: 0 }}>{vacio}</p> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
          {filas.map((r) => (
            <li key={r.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, borderBottom: '1px solid var(--linea)', paddingBottom: 8 }}>
              <span><strong>{r.guests?.full_name ?? 'Huésped'}</strong><br /><span className="chica">{r.rooms?.name} · {fecha(r.check_in)} al {fecha(r.check_out)} · {r.adults + r.children} pers.</span></span>
              <span className={`estado-res ${r.status}`}>{ESTADOS[r.status]}</span>
            </li>
          ))}
        </ul>
      )}
      <Link href="/business/reservas" className="chica">Ver todas las reservas</Link>
    </section>
  )

  return (
    <>
      <header><div><p className="chica" style={{ margin: 0 }}>Plan {plan?.name}</p><h1>{est.name}</h1></div>
        {tiene('reservas') && <Link className="btn oscuro" href="/business/reservas#nueva">Cargar reserva</Link>}</header>

      {pasos.some((p) => !p.ok) && (
        <section className="tarjeta" style={{ display: 'grid', gap: 10 }}>
          <h2 className="subtitulo" style={{ fontSize: 22 }}>Completá tu ficha para que te encuentren</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
            {pasos.map((p) => <li key={p.t}><span className={p.ok ? 'si' : 'no'} aria-hidden="true">{p.ok ? '✓' : '○'}</span> {p.t}{p.ok ? '' : ' — pendiente'}</li>)}
          </ul>
          <Link className="btn ambar chico" href="/business/alojamiento" style={{ justifySelf: 'start' }}>Completar ficha</Link>
        </section>
      )}

      {tiene('reservas') ? (
        <>
          <div className="kpis">{kpis.map((k) => <div className="kpi" key={k.t}><span>{k.t}</span><strong>{k.v}</strong></div>)}</div>
          <div className="dos">
            {lista('Solicitudes por confirmar', pendientes, 'No tenés solicitudes pendientes.')}
            {lista('Próximas llegadas', llegadas, 'No hay llegadas en los próximos 7 días.')}
          </div>
        </>
      ) : (
        <div className="bloqueado">
          <h2 className="subtitulo">Gestioná tus reservas desde acá</h2>
          <p style={{ margin: 0, maxWidth: '60ch' }}>Con el plan {conReservas?.name ?? 'de reservas'} tenés calendario, habitaciones, reservas online y manuales, señas y estos indicadores del mes: ocupación, cobros, llegadas y salidas.</p>
          <Link className="btn ambar" href="/business/plan">Ver planes</Link>
        </div>
      )}
    </>
  )
}
