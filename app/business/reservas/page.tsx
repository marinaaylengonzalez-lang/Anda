import Link from 'next/link'
import Formulario from '@/components/Formulario'
import Rapido from '@/components/Rapido'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { plata, desglose, ESTADOS, enlaceWhatsApp, fecha, hoyAR, noches } from '@/lib/formato'
import { cambiarEstadoReserva, editarReserva, guardarConfirmacion, registrarPago } from '../acciones'
import { esAdministrador } from '@/lib/roles'

type Res = {
  id: string; code: string; check_in: string; check_out: string; status: string; source: string; total_ars: number | null
  adults: number; children: number; notes: string | null; created_at: string
  room_id: string; rate_plan_name: string | null; promo_name: string | null; member_discount_pct: number | null; cleaning_ars: number | null; vat_ars: number | null; vat_mode: string | null; guests: { full_name: string; phone: string | null; email: string | null } | null; rooms: { name: string } | null
}
type Busqueda = { ver?: string; abrir?: string }

/** Botón de una sola acción que cambia el estado; la base valida superposiciones. */
const VISTAS = { proximas: 'Próximas y en curso', pendientes: 'Por confirmar', pasadas: 'Pasadas', todas: 'Todas' } as const
const ORIGEN: Record<string, string> = { anda: 'RentalMundo', manual: 'Manual', whatsapp: 'WhatsApp', telefono: 'Teléfono', otro: 'Otro' }

export default async function Reservas({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const { sb, est, tiene, rol } = await contextoNegocio()
  if (!est) return null
  const ars = plata(est.moneda) // precios en la moneda del alojamiento (pesos o reales)
  if (!tiene('reservas')) {
    const plan = planQueIncluye(await getPlanes(sb), 'reservas')
    return (<><header><h1>Reservas</h1></header><Bloqueado funcion="El gestor de reservas" plan={plan?.name} detalle="Todas tus reservas en un solo lugar, entren por RentalMundo, WhatsApp o teléfono, con señas, saldos y confirmaciones. El sistema no te deja vender dos veces la misma habitación." /></>)
  }
  const sp = await searchParams
  const ver = (sp.ver && sp.ver in VISTAS ? sp.ver : 'proximas') as keyof typeof VISTAS
  const hoy = hoyAR()

  let q = sb.from('reservations')
    .select('id, code, room_id, check_in, check_out, status, source, total_ars, adults, children, notes, created_at, rate_plan_name, promo_name, member_discount_pct, cleaning_ars, vat_ars, vat_mode, guests(full_name, phone, email), rooms(name)')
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
  // Con Mercado Pago conectado, una solicitud se puede aceptar pidiendo la seña online
  const { data: modo } = await sb.from('establishments').select('confirmacion_automatica').eq('id', est.id).single()
  const { data: cuentaMP } = tiene('cobro_mp') ? await sb.rpc('mp_mi_cuenta', { p_org: est.org_id }) : { data: null }
  // Mensajes listos (plan con 'mensajes'): recordatorio de llegada y pedido de opinión
  const { data: datosEst } = tiene('mensajes')
    ? await sb.from('establishments').select('address, city, check_in_time').eq('id', est.id).single()
    : { data: null }
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || ''
  const listos = (r: Res) => {
    if (!datosEst || !r.guests?.phone || r.status === 'cancelada') return []
    const nombre = r.guests.full_name.split(' ')[0]
    const m: [string, string][] = []
    if (r.check_in >= hoy && r.status !== 'pendiente') m.push(['Recordatorio de llegada', `Hola ${nombre}! Te esperamos el ${fecha(r.check_in)} en ${est.name}.${datosEst.check_in_time ? ` Podés entrar desde las ${datosEst.check_in_time.slice(0, 5)}.` : ''}${datosEst.address ? ` La dirección es ${[datosEst.address, datosEst.city].filter(Boolean).join(', ')}.` : ''} Si necesitás algo antes de llegar, escribinos por acá.`])
    if (r.status === 'finalizada') m.push(['Pedir opinión', `Hola ${nombre}, gracias por elegir ${est.name}! Si tenés un minuto, tu opinión nos ayuda muchísimo${r.source === 'anda' ? `: entrá a ${sitio}/mi-cuenta y dejala en tu reserva ${r.code}` : ''}. ¡Te esperamos de nuevo!`])
    if (r.status === 'finalizada') m.push(['Invitar a volver', `Hola ${nombre}! Desde ${est.name} queríamos invitarte a volver. Si reservás directo con nosotros por RentalMundo ${sitio}/alojamiento/${est.slug} tenés el mejor precio, sin comisiones.`])
    return m
  }
  const { data: pagos } = reservas.length
    ? await sb.from('reservation_payments').select('reservation_id, amount_ars, kind, method, paid_on').in('reservation_id', reservas.map((r) => r.id)).order('paid_on')
    : { data: [] }
  const pagosDe = (id: string) => (pagos ?? []).filter((p) => p.reservation_id === id)

  return (
    <>
      <header><div><h1>Reservas</h1><p style={{ margin: '.4em 0 0' }}>Confirmá solicitudes, registrá señas y seguí cada estadía.</p></div><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><a className="btn linea chico" href="/business/exportar/reservas" download>Descargar planilla</a><Link className="btn" href="/business/reservas/nueva">+ Cargar reserva</Link></div></header>
      {tiene('reservas_online') && esAdministrador(rol) && (
        <details className="tarjeta">
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Reservas online: {modo?.confirmacion_automatica ? 'se confirman solas' : 'las confirmás vos'}</summary>
          <Formulario accion={guardarConfirmacion} boton="Guardar" className="confirmacion-modo" claseBoton="chico">
            <label><input type="radio" name="modo" value="manual" defaultChecked={!modo?.confirmacion_automatica} /><span><b>Las confirmo yo.</b> Cada solicitud te llega por email y al celular, y la aceptás o rechazás desde acá.</span></label>
            <label><input type="radio" name="modo" value="automatica" defaultChecked={!!modo?.confirmacion_automatica} /><span><b>Se confirman solas.</b> Si las fechas están libres, el viajero recibe la confirmación al instante{cuentaMP ? ' y el enlace para pagar la seña con Mercado Pago' : ''}. Mantené el calendario y Booking/Airbnb al día.</span></label>
          </Formulario>
        </details>
      )}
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
              <details key={r.id} className="caja" id={`r-${r.code}`} open={sp.abrir === r.code || undefined}>
                <summary>
                  <span>{r.guests?.full_name ?? 'Huésped'} · {r.rooms?.name}<br /><span className="chica" style={{ fontWeight: 400 }}>{fecha(r.check_in)} al {fecha(r.check_out)} · {noches(r.check_in, r.check_out)} noches · {r.adults + r.children} pers. · {ORIGEN[r.source]} · {r.code}</span></span>
                  <span className={`estado-res ${r.status}`}>{ESTADOS[r.status]}</span>
                </summary>
                <div style={{ display: 'grid', gap: 16 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {r.status === 'pendiente' && cuentaMP && Number(r.total_ars) > 0 && <Rapido id={r.id} estado="sena_pendiente" texto="Aceptar y pedir seña" clase="oscuro" />}
                    {['pendiente', 'sena_pendiente'].includes(r.status) && <Rapido id={r.id} estado="confirmada" texto={r.status === 'pendiente' && cuentaMP ? 'Confirmar sin seña' : 'Confirmar'} clase={r.status === 'pendiente' && cuentaMP ? 'linea' : 'oscuro'} />}
                    {r.status === 'pendiente' && <Rapido id={r.id} estado="cancelada" texto="Rechazar" confirmar="¿Rechazar esta solicitud? El viajero la verá cancelada." />}
                    {['confirmada', 'parcialmente_pagada', 'pagada'].includes(r.status) && r.check_in <= hoy && <Rapido id={r.id} estado="check_in" texto="Hacer check-in" clase="oscuro" />}
                    {r.status === 'check_in' && <Rapido id={r.id} estado="finalizada" texto="Hacer check-out" clase="oscuro" />}
                    {!['cancelada', 'finalizada', 'pendiente'].includes(r.status) && <Rapido id={r.id} estado="cancelada" texto="Cancelar reserva" confirmar="¿Cancelar esta reserva? Las fechas quedan libres." />}
                  </div>
                  {(r.rate_plan_name || r.promo_name || r.member_discount_pct) && <p className="chica" style={{ margin: 0 }}>{[r.rate_plan_name && `Tarifa: ${r.rate_plan_name}`, r.promo_name && `Promoción: ${r.promo_name}`, r.member_discount_pct && `Descuento RentalMundo ${Number(r.member_discount_pct)}%`].filter(Boolean).join(' · ')}</p>}
                  {desglose(r.total_ars, r.cleaning_ars, r.vat_ars, r.vat_mode, est.moneda) && <p className="chica" style={{ margin: 0 }}>Para tu factura: {desglose(r.total_ars, r.cleaning_ars, r.vat_ars, r.vat_mode, est.moneda)!.join(' · ')}</p>}
                  <p style={{ margin: 0 }}>Total: <strong>{ars(r.total_ars)}</strong> · Cobrado: <strong>{ars(pagado)}</strong>{saldo != null && <> · Saldo: <strong>{ars(saldo)}</strong></>}</p>
                  {r.guests?.phone && <p style={{ margin: 0 }}>Teléfono: {r.guests.phone} · <a href={enlaceWhatsApp(r.guests.phone, `Hola ${r.guests.full_name.split(' ')[0]}, te escribo de ${est.name} por tu reserva ${r.code}.`)} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a> · <a href={enlaceWhatsApp(r.guests.phone, `Hola ${r.guests.full_name.split(' ')[0]}! Te confirmo tu reserva en ${est.name}:\n• Código: ${r.code}\n• ${r.rooms?.name ?? 'Habitación'}\n• Entrada: ${fecha(r.check_in)} · Salida: ${fecha(r.check_out)} (${noches(r.check_in, r.check_out)} noches)\n• Personas: ${r.adults + r.children}${r.total_ars != null ? `${desglose(r.total_ars, r.cleaning_ars, r.vat_ars, r.vat_mode, est.moneda) ? `\n• ${desglose(r.total_ars, r.cleaning_ars, r.vat_ars, r.vat_mode, est.moneda)!.join(' · ')}` : ''}\n• Total: ${ars(r.total_ars)} · Pagado: ${ars(pagado)} · Saldo: ${ars(saldo)}` : ''}\n¡Te esperamos!`)} target="_blank" rel="noopener noreferrer">Enviar confirmación</a></p>}
                  {listos(r).length > 0 && <p style={{ margin: 0 }}>Mensajes listos: {listos(r).map(([t, txt], i) => <span key={t}>{i > 0 && ' · '}<a href={enlaceWhatsApp(r.guests!.phone!, txt)} target="_blank" rel="noopener noreferrer">{t}</a></span>)}</p>}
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
                        <label>Monto ({est.moneda === 'BRL' ? 'R$' : '$'})<input name="amount_ars" type="number" min={1} step={1} required /></label>
                        <label>Fecha<input name="paid_on" type="date" required defaultValue={hoy} /></label>
                      </div>
                      <div className="fila">
                        <label>Tipo<select name="kind" defaultValue="sena"><option value="sena">Seña</option><option value="saldo">Saldo</option><option value="pago">Pago</option></select></label>
                        <label>Medio<select name="method" defaultValue="transferencia"><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="tarjeta">Tarjeta</option><option value="mercadopago">Mercado Pago</option><option value="otro">Otro</option></select></label>
                      </div>
                    </Formulario>
                  </div>
                  <details>
                    <summary className="chica" style={{ fontWeight: 600 }}>Editar fechas, habitación o total</summary>
                    <Formulario accion={editarReserva} boton="Guardar cambios">
                      <input type="hidden" name="id" value={r.id} />
                      <div className="fila">
                        <label>Habitación<select name="room_id" defaultValue={r.room_id}>{(habitaciones ?? []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
                        <label>Entrada<input name="check_in" type="date" required defaultValue={r.check_in} /></label>
                        <label>Salida<input name="check_out" type="date" required defaultValue={r.check_out} /></label>
                      </div>
                      <div className="fila">
                        <label>Adultos<input name="adults" type="number" min={1} max={30} required defaultValue={r.adults} /></label>
                        <label>Niños<input name="children" type="number" min={0} max={30} defaultValue={r.children} /></label>
                        <label>Total ({est.moneda === 'BRL' ? 'R$' : '$'})<input name="total_ars" type="number" min={0} step={1} defaultValue={r.total_ars ?? ''} /></label>
                      </div>
                      <label className="check"><input type="checkbox" name="recalcular" value="si" /> Recalcular el total con los precios de la habitación</label>
                      <label>Notas<textarea name="notes" maxLength={2000} defaultValue={r.notes ?? ''} style={{ minHeight: 70 }} /></label>
                    </Formulario>
                  </details>
                  <p className="chica" style={{ margin: 0 }}>Los pagos que registrás acá son tu control interno: no se procesan por RentalMundo. Al registrar un pago, la reserva pasa sola a parcialmente pagada o pagada.</p>
                </div>
              </details>
            )
          })}
        </div>
      )}

    </>
  )
}
