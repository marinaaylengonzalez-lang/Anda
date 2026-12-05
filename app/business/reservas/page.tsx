import Link from 'next/link'
import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { ars, ESTADOS, enlaceWhatsApp, fecha, hoyAR, noches, sumarDias } from '@/lib/formato'
import { cambiarEstadoReserva, crearReservaManual, registrarPago } from '../acciones'

type Res = {
  id: string; code: string; check_in: string; check_out: string; status: string; source: string; total_ars: number | null
  adults: number; children: number; notes: string | null; created_at: string
  guests: { full_name: string; phone: string | null; email: string | null } | null; rooms: { name: string } | null
}
const VISTAS = { proximas: 'Próximas y en curso', pendientes: 'Por confirmar', pasadas: 'Pasadas', todas: 'Todas' } as const
const ORIGEN: Record<string, string> = { anda: 'ANDÁ', manual: 'Manual', whatsapp: 'WhatsApp', telefono: 'Teléfono', otro: 'Otro' }

export default async function Reservas({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('reservas')) {
    const plan = planQueIncluye(await getPlanes(sb), 'reservas')
    return (<><header><h1>Reservas</h1></header><Bloqueado funcion="El gestor de reservas" plan={plan?.name} detalle="Todas tus reservas en un solo lugar, entren por ANDÁ, WhatsApp o teléfono, con señas, saldos y confirmaciones. El sistema no te deja vender dos veces la misma habitación." /></>)
  }
  const { ver: verParam } = await searchParams
  const ver = (verParam && verParam in VISTAS ? verParam : 'proximas') as keyof typeof VISTAS
  const hoy = hoyAR()

  let q = sb.from('reservations')
    .select('id, code, check_in, check_out, status, source, total_ars, adults, children, notes, created_at, guests(full_name, phone, email), rooms(name)')
    .eq('establishment_id', est.id)
  if (ver === 'proximas') q = q.gte('check_out', hoy).neq('status', 'cancelada').order('check_in')
  if (ver === 'pendientes') q = q.in('status', ['pendiente', 'sena_pendiente']).order('check_in')
  if (ver === 'pasadas') q = q.lt('check_out', hoy).order('check_in', { ascending: false })
  if (ver === 'todas') q = q.order('check_in', { ascending: false })
  const [{ data }, { data: habitaciones }] = await Promise.all([
    q.limit(100),
    sb.from('rooms').select('id, name, capacity').eq('establishment_id', est.id).eq('active', true).order('name'),
  ])
  const reservas = (data ?? []) as unknown as Res[]
  const { data: pagos } = reservas.length
    ? await sb.from('reservation_payments').select('reservation_id, amount_ars, kind, method, paid_on').in('reservation_id', reservas.map((r) => r.id)).order('paid_on')
    : { data: [] }
  const pagosDe = (id: string) => (pagos ?? []).filter((p) => p.reservation_id === id)

  return (
    <>
      <header><div><h1>Reservas</h1><p style={{ margin: '.4em 0 0' }}>Confirmá solicitudes, registrá señas y seguí cada estadía.</p></div><a className="btn oscuro" href="#nueva">Cargar reserva</a></header>
      <nav aria-label="Filtrar reservas" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {Object.entries(VISTAS).map(([k, t]) => <Link key={k} className={`btn chico ${k === ver ? 'oscuro' : 'linea'}`} href={`/business/reservas?ver=${k}`}>{t}</Link>)}
      </nav>

      {reservas.length === 0 ? <div className="vacio"><p>No hay reservas en esta vista.</p></div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {reservas.map((r) => {
            const lista = pagosDe(r.id)
            const pagado = lista.reduce((s, p) => s + Number(p.amount_ars), 0)
            const saldo = r.total_ars != null ? Number(r.total_ars) - pagado : null
            return (
              <details key={r.id} className="caja">
                <summary>
                  <span>{r.guests?.full_name ?? 'Huésped'} · {r.rooms?.name}<br /><span className="chica" style={{ fontWeight: 400 }}>{fecha(r.check_in)} al {fecha(r.check_out)} · {noches(r.check_in, r.check_out)} noches · {r.adults + r.children} pers. · {ORIGEN[r.source]} · {r.code}</span></span>
                  <span className={`estado-res ${r.status}`}>{ESTADOS[r.status]}</span>
                </summary>
                <div style={{ display: 'grid', gap: 16 }}>
                  <p style={{ margin: 0 }}>Total: <strong>{ars(r.total_ars)}</strong> · Cobrado: <strong>{ars(pagado)}</strong>{saldo != null && <> · Saldo: <strong>{ars(saldo)}</strong></>}</p>
                  {r.guests?.phone && <p style={{ margin: 0 }}>Teléfono: {r.guests.phone} · <a href={enlaceWhatsApp(r.guests.phone, `Hola ${r.guests.full_name.split(' ')[0]}, te escribo de ${est.name} por tu reserva ${r.code}.`)} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a></p>}
                  {r.guests?.email && <p style={{ margin: 0 }}>Email: {r.guests.email}</p>}
                  {r.notes && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>Notas: {r.notes}</p>}
                  {lista.length > 0 && <ul style={{ margin: 0 }}>{lista.map((p, i) => <li key={i}>{fecha(p.paid_on)} · {ars(p.amount_ars)} · {p.kind === 'sena' ? 'Seña' : p.kind === 'saldo' ? 'Saldo' : 'Pago'} ({p.method})</li>)}</ul>}
                  <div className="dos">
                    <Formulario accion={cambiarEstadoReserva} boton="Cambiar estado" className="form">
                      <input type="hidden" name="id" value={r.id} />
                      <label>Estado<select name="status" defaultValue={r.status}>{Object.entries(ESTADOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
                    </Formulario>
                    <Formulario accion={registrarPago} boton="Registrar pago" className="form">
                      <input type="hidden" name="reservation_id" value={r.id} />
                      <div className="fila">
                        <label>Monto (ARS)<input name="amount_ars" type="number" min={1} step={1} required /></label>
                        <label>Fecha<input name="paid_on" type="date" required defaultValue={hoy} /></label>
                      </div>
                      <div className="fila">
                        <label>Tipo<select name="kind" defaultValue="sena"><option value="sena">Seña</option><option value="saldo">Saldo</option><option value="pago">Pago</option></select></label>
                        <label>Medio<select name="method" defaultValue="transferencia"><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="tarjeta">Tarjeta</option><option value="mercadopago">Mercado Pago</option><option value="otro">Otro</option></select></label>
                      </div>
                    </Formulario>
                  </div>
                  <p className="chica" style={{ margin: 0 }}>Los pagos que registrás acá son tu control interno: no se procesan por ANDÁ.</p>
                </div>
              </details>
            )
          })}
        </div>
      )}

      <section className="tarjeta" id="nueva">
        <h2 className="subtitulo" style={{ fontSize: 22, marginBottom: 12 }}>Cargar una reserva</h2>
        {(habitaciones ?? []).length === 0 ? <p className="aviso info">Primero cargá tus habitaciones. <Link href="/business/habitaciones">Ir a habitaciones</Link></p> : (
          <Formulario accion={crearReservaManual} boton="Guardar reserva">
            <div className="fila">
              <label>Habitación<select name="room_id" required defaultValue="">{[<option key="" value="" disabled>Elegí</option>, ...(habitaciones ?? []).map((h) => <option key={h.id} value={h.id}>{h.name} (hasta {h.capacity})</option>)]}</select></label>
              <label>Entrada<input name="check_in" type="date" required defaultValue={hoy} /></label>
              <label>Salida<input name="check_out" type="date" required defaultValue={sumarDias(hoy, 1)} /></label>
            </div>
            <div className="fila">
              <label>Huésped<input name="guest_name" required minLength={2} maxLength={120} /></label>
              <label>Teléfono<input name="guest_phone" type="tel" maxLength={25} /></label>
              <label>Email<input name="guest_email" type="email" maxLength={160} /></label>
            </div>
            <div className="fila">
              <label>Adultos<input name="adults" type="number" min={1} max={30} required defaultValue={2} /></label>
              <label>Niños<input name="children" type="number" min={0} max={30} defaultValue={0} /></label>
              <label>Total (ARS)<input name="total_ars" type="number" min={0} step={1} /></label>
            </div>
            <div className="fila">
              <label>Llegó por<select name="source" defaultValue="whatsapp"><option value="whatsapp">WhatsApp</option><option value="telefono">Teléfono</option><option value="manual">En persona</option><option value="otro">Otro</option></select></label>
              <label>Estado inicial<select name="status" defaultValue="confirmada"><option value="confirmada">Confirmada</option><option value="sena_pendiente">Seña pendiente</option><option value="pendiente">Pendiente</option></select></label>
            </div>
            <label>Notas<textarea name="notes" maxLength={2000} style={{ minHeight: 80 }} /></label>
          </Formulario>
        )}
      </section>
    </>
  )
}
