'use server'
import { avisarViajero, enviarEmail } from '@/lib/email'
import type { ResumenReserva } from '@/lib/resumen-reserva'
import type { Idioma } from '@/lib/idioma-textos'
import { SITIO } from '@/lib/seo'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { contextoNegocio, COOKIE_EST } from '@/lib/negocio'
import { supabaseServidor } from '@/lib/supabase'
import { campo, esFecha } from '@/lib/formato'
import { mensajeError, type Estado } from '@/lib/errores'
import { totalSugerido } from '@/lib/reservas'
import { CANALES, sincronizarCanal, urlSegura } from '@/lib/canales'
import { getCambio, getPlanes, precioArs } from '@/lib/datos'
import { claveServidor } from '@/lib/mercadopago'
import { cancelarSuscripcion, crearSuscripcion, planesMpListo } from '@/lib/mp-planes'
import { MESES_ANUAL } from '@/components/Planes'

const UUID = /^[0-9a-f-]{36}$/
const num = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? '').trim().replace(',', '.')
  return v === '' ? null : Number(v)
}

/** Contexto con alojamiento obligatorio; la base vuelve a verificar permisos y plan (RLS). */
async function ctx() {
  const c = await contextoNegocio()
  if (!c.est) throw new Error('Sin alojamiento')
  return c as typeof c & { est: NonNullable<typeof c.est> }
}

// ---------- Cuenta y alojamiento ----------

export async function elegirAlojamiento(fd: FormData) {
  const id = campo(fd, 'est', 40)
  const { establecimientos } = await contextoNegocio()
  if (establecimientos.some((e) => e.id === id)) {
    ;(await cookies()).set(COOKIE_EST, id, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/business', maxAge: 60 * 60 * 24 * 365 })
  }
  revalidatePath('/business', 'layout')
}

export async function crearMiAlojamiento(_: Estado, fd: FormData): Promise<Estado> {
  const sb = await supabaseServidor()
  const { error } = await sb.rpc('crear_mi_alojamiento', {
    p_nombre: campo(fd, 'nombre', 120), p_tipo: campo(fd, 'tipo', 40),
    p_provincia: Number(fd.get('provincia')) || null, p_ciudad: campo(fd, 'ciudad', 80),
  })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  redirect('/business/alojamiento')
}

export async function sumarAlojamiento(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const nombre = campo(fd, 'nombre', 120)
  if (nombre.length < 2) return { error: 'Escribí el nombre del alojamiento.' }
  const { data, error } = await sb.from('establishments').insert({
    org_id: est.org_id, slug: 'tmp', name: nombre, type_code: campo(fd, 'tipo', 40) || null,
    province_id: Number(fd.get('provincia')) || null, city: campo(fd, 'ciudad', 80) || null,
  }).select('id').single()
  if (error) return { error: mensajeError(error) }
  ;(await cookies()).set(COOKIE_EST, data.id, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/business', maxAge: 60 * 60 * 24 * 365 })
  revalidatePath('/business', 'layout')
  return { ok: `Sumaste ${nombre}. Ya lo podés completar en “Mi alojamiento”.` }
}

export async function guardarAlojamiento(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const whatsapp = campo(fd, 'whatsapp', 25).replace(/\D/g, '')
  const web = campo(fd, 'website', 200)
  const portada = campo(fd, 'cover_url', 500)
  const lat = num(fd, 'lat'), lng = num(fd, 'lng')
  const ninosGratis = num(fd, 'kids_free_under')
  const iva = campo(fd, 'vat_mode', 20) || 'incluido', limpieza = num(fd, 'cleaning_fee_ars') ?? 0
  if (!['incluido', 'mas_iva', 'no_aplica'].includes(iva)) return { error: 'Elegí cómo publicás tus precios respecto del IVA.' }
  if (isNaN(limpieza) || limpieza < 0) return { error: 'Revisá el cargo de limpieza.' }
  if (ninosGratis != null && (!Number.isInteger(ninosGratis) || ninosGratis < 1 || ninosGratis > 17)) return { error: 'La edad de niños sin cargo va de 1 a 17 años.' }
  if (campo(fd, 'name', 120).length < 2) return { error: 'El nombre tiene que tener al menos 2 letras.' }
  if (whatsapp && (whatsapp.length < 8 || whatsapp.length > 15)) return { error: 'Revisá el WhatsApp: con código de país y área, solo números. Ej.: 5493757123456.' }
  if (web && !/^https?:\/\//i.test(web)) return { error: 'El sitio web tiene que empezar con https://' }
  if (portada && !/^https:\/\/[^/]+\/.+/i.test(portada)) return { error: 'La foto de portada tiene que ser el enlace directo a una imagen (https://…/foto.jpg), no a una página web. Si tu plan incluye fotos, subilas desde Fotos.' }
  if ((lat != null && (isNaN(lat) || lat < -90 || lat > 90)) || (lng != null && (isNaN(lng) || lng < -180 || lng > 180))) return { error: 'Revisá las coordenadas del mapa.' }
  const { error } = await sb.from('establishments').update({
    name: campo(fd, 'name', 120), type_code: campo(fd, 'type_code', 40) || null,
    province_id: Number(fd.get('province_id')) || null, city: campo(fd, 'city', 80) || null,
    address: campo(fd, 'address', 160) || null, postal_code: campo(fd, 'postal_code', 8) || null,
    lat, lng, description: campo(fd, 'description', 5000) || null, policies: campo(fd, 'policies', 4000) || null,
    whatsapp: whatsapp || null, phone: campo(fd, 'phone', 25) || null, email: campo(fd, 'email', 160).toLowerCase() || null,
    website: web || null, cover_url: portada || null,
    check_in_time: campo(fd, 'check_in_time', 5) || null, check_out_time: campo(fd, 'check_out_time', 5) || null, kids_free_under: ninosGratis,
    vat_mode: iva, cleaning_fee_ars: limpieza, foreign_vat_refund: fd.get('foreign_vat_refund') === 'si',
    cancel_policy: ['flexible', 'moderada', 'estricta'].includes(String(fd.get('cancel_policy'))) ? String(fd.get('cancel_policy')) : null,
    amenities: fd.getAll('amenities').map(String).filter((a) => a.length <= 40).slice(0, 40),
  }).eq('id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: 'Cambios guardados.' }
}

export async function cambiarPublicacion(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const estado = fd.get('estado') === 'publicado' ? 'publicado' : 'borrador'
  const { error } = await sb.from('establishments').update({ status: estado }).eq('id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: estado === 'publicado' ? 'Tu alojamiento ya aparece en RentalMundo.' : 'Tu alojamiento dejó de mostrarse en RentalMundo.' }
}

export async function guardarEmpresa(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const cuit = campo(fd, 'cuit', 13).replace(/\D/g, '')
  if (cuit && cuit.length !== 11) return { error: 'El CUIT tiene 11 números.' }
  const { error } = await sb.from('organizations').update({ legal_name: campo(fd, 'legal_name', 160) || null, cuit: cuit || null }).eq('id', est.org_id)
  if (error) return { error: mensajeError(error, 'Solo el dueño o un administrador puede cambiar estos datos.') }
  return { ok: 'Datos fiscales guardados.' }
}

// ---------- Habitaciones ----------

/** Lee y valida los datos compartidos de un tipo de habitación. */
function datosTipo(fd: FormData): { error: string } | { datos: Record<string, unknown>; unidades: string[] } {
  const capacidad = Number(fd.get('capacity'))
  const precio = num(fd, 'base_price_ars')
  const modo = campo(fd, 'price_mode', 20) || 'habitacion'
  const incluidas = num(fd, 'included_guests'), extra = num(fd, 'extra_person_ars'), m2 = num(fd, 'size_m2')
  const minimo = Number(fd.get('min_nights') || 1)
  const nombre = campo(fd, 'type_name', 80)
  const cantidad = Number(fd.get('cantidad'))
  const unidades = [...new Set(String(fd.get('unidades') ?? '').split('\n').map((x) => x.trim().slice(0, 80)).filter(Boolean))]
  if (nombre.length < 1) return { error: 'Poné un nombre al tipo de habitación.' }
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 60) return { error: 'La cantidad va de 1 a 60 habitaciones de este tipo.' }
  // La cantidad manda: sobran nombres → se quitan los últimos; faltan → se completan como "Tipo 2", "Tipo 3"…
  unidades.splice(cantidad)
  for (let n = 1; unidades.length < cantidad; n++) {
    const nuevo = `${nombre} ${n}`.slice(0, 80)
    if (!unidades.includes(nuevo)) unidades.push(nuevo)
  }
  if (!Number.isInteger(capacidad) || capacidad < 1 || capacidad > 30) return { error: 'La capacidad va de 1 a 30 personas.' }
  if (precio != null && (isNaN(precio) || precio < 0)) return { error: 'Revisá el precio por noche.' }
  if (m2 != null && (!Number.isInteger(m2) || m2 < 5 || m2 > 2000)) return { error: 'El tamaño va de 5 a 2000 m².' }
  if (!Number.isInteger(minimo) || minimo < 1 || minimo > 60) return { error: 'La estadía mínima va de 1 a 60 noches.' }
  if (!['habitacion', 'persona', 'base_extra'].includes(modo)) return { error: 'Elegí cómo cobrás la habitación.' }
  if (modo === 'base_extra') {
    if (incluidas == null || !Number.isInteger(incluidas) || incluidas < 1 || incluidas > capacidad) return { error: `Indicá para cuántas personas es el precio base (de 1 a ${capacidad}).` }
    if (extra == null || isNaN(extra) || extra < 0) return { error: 'Indicá cuánto cobrás por cada persona adicional.' }
  }
  return {
    unidades,
    datos: {
      type_name: nombre, capacity: capacidad, beds: campo(fd, 'beds', 120) || null, description: campo(fd, 'description', 1500) || null,
      base_price_ars: precio, active: fd.get('active') !== 'no', size_m2: m2, min_nights: minimo,
      room_amenities: fd.getAll('room_amenities').map(String).filter((a) => a.length <= 40).slice(0, 40),
      price_mode: modo, included_guests: modo === 'base_extra' ? incluidas : null, extra_person_ars: modo === 'base_extra' ? extra : null,
    },
  }
}

export async function guardarTipo(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const r = datosTipo(fd)
  if ('error' in r) return r
  const tipo = campo(fd, 'type_id', 40)
  if (tipo && !UUID.test(tipo)) return { error: 'Tipo inválido.' }

  if (!tipo) {
    const type_id = crypto.randomUUID()
    const { error } = await sb.from('rooms').insert(r.unidades.map((name) => ({ ...r.datos, name, type_id, establishment_id: est.id })))
    if (error) return { error: mensajeError(error) }
    revalidatePath('/business', 'layout')
    return { ok: `Tipo creado con ${r.unidades.length} ${r.unidades.length === 1 ? 'unidad' : 'unidades'}.` }
  }

  const { data: actuales } = await sb.from('rooms').select('id, name').eq('establishment_id', est.id).eq('type_id', tipo)
  if (!actuales?.length) return { error: 'Ese tipo de habitación ya no existe.' }
  const quitar = actuales.filter((u) => !r.unidades.includes(u.name))
  const sumar = r.unidades.filter((n) => !actuales.some((u) => u.name === n))

  const { error } = await sb.from('rooms').update(r.datos).eq('establishment_id', est.id).eq('type_id', tipo)
  if (error) return { error: mensajeError(error) }
  if (sumar.length) {
    const { error: e2 } = await sb.from('rooms').insert(sumar.map((name) => ({ ...r.datos, name, type_id: tipo, establishment_id: est.id })))
    if (e2) return { error: mensajeError(e2) }
  }
  const trabadas: string[] = []
  for (const u of quitar) {
    const { error: e3 } = await sb.from('rooms').delete().eq('id', u.id)
    if (e3) trabadas.push(u.name)
  }
  revalidatePath('/business', 'layout')
  return trabadas.length
    ? { error: `Guardamos los cambios, pero no pudimos quitar ${trabadas.join(', ')} porque tiene reservas. Movelas a otra unidad o pausá el tipo.` }
    : { ok: `Tipo actualizado${sumar.length ? ` · ${sumar.length} ${sumar.length === 1 ? 'unidad nueva' : 'unidades nuevas'}` : ''}${quitar.length ? ` · ${quitar.length} quitada${quitar.length === 1 ? '' : 's'}` : ''}.` }
}

export async function duplicarTipo(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const tipo = campo(fd, 'type_id', 40)
  if (!UUID.test(tipo)) return { error: 'Tipo inválido.' }
  const { data: base } = await sb.from('rooms')
    .select('type_name, capacity, beds, description, base_price_ars, active, price_mode, included_guests, extra_person_ars, size_m2, room_amenities, min_nights')
    .eq('establishment_id', est.id).eq('type_id', tipo).limit(1).maybeSingle()
  if (!base) return { error: 'Ese tipo de habitación ya no existe.' }
  const nombre = `${base.type_name} (copia)`.slice(0, 80)
  const { error } = await sb.from('rooms').insert({ ...base, type_name: nombre, name: `${nombre} 1`.slice(0, 80), type_id: crypto.randomUUID(), establishment_id: est.id })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: `Creamos "${nombre}". Abrilo abajo para cambiarle el nombre, las unidades y el precio.` }
}

// ---------- Reservas ----------

export async function crearReservaManual(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const room = campo(fd, 'room_id', 40)
  const entrada = campo(fd, 'check_in', 10), salida = campo(fd, 'check_out', 10)
  const adultos = Number(fd.get('adults')), ninos = Number(fd.get('children') || 0)
  const nombre = campo(fd, 'guest_name', 120)
  let total = num(fd, 'total_ars')
  const estado = campo(fd, 'status', 30)
  const origen = campo(fd, 'source', 20)
  const plan = campo(fd, 'plan', 40)
  if (plan && !UUID.test(plan)) return { error: 'Elegí la tarifa.' }
  if (!UUID.test(room)) return { error: 'Elegí la habitación.' }
  if (!esFecha(entrada) || !esFecha(salida) || salida <= entrada) return { error: 'La salida tiene que ser después de la entrada.' }
  if (!Number.isInteger(adultos) || adultos < 1 || !Number.isInteger(ninos) || ninos < 0) return { error: 'Indicá cuántas personas son.' }
  if (nombre.length < 2) return { error: 'Escribí el nombre del huésped.' }
  if (total != null && (isNaN(total) || total < 0)) return { error: 'Revisá el total.' }
  if (!['pendiente', 'sena_pendiente', 'confirmada'].includes(estado)) return { error: 'Elegí el estado inicial.' }
  if (!['manual', 'whatsapp', 'telefono', 'otro'].includes(origen)) return { error: 'Elegí por dónde llegó la reserva.' }
  let desglose: { limpieza?: number; iva?: number; iva_modo?: string } = {}
  if (total == null) {
    const { data: cot } = await sb.rpc('cotizar_estadia', { p_room: room, p_in: entrada, p_out: salida, p_adultos: adultos, p_ninos: ninos, p_plan: plan || null })
    if (cot) { total = Number(cot.total); desglose = cot }
  }
  const { data: tarifa } = plan ? await sb.from('rate_plans').select('id, name').eq('id', plan).eq('establishment_id', est.id).maybeSingle() : { data: null }

  const { data: huesped, error: e1 } = await sb.from('guests').insert({
    establishment_id: est.id, full_name: nombre, email: campo(fd, 'guest_email', 160).toLowerCase() || null,
    phone: campo(fd, 'guest_phone', 25) || null, country: campo(fd, 'guest_country', 60) || null,
  }).select('id').single()
  if (e1) return { error: mensajeError(e1) }
  const { data, error } = await sb.from('reservations').insert({
    establishment_id: est.id, room_id: room, guest_id: huesped.id, check_in: entrada, check_out: salida,
    adults: adultos, children: ninos, status: estado, source: origen, total_ars: total, notes: campo(fd, 'notes', 2000) || null,
    rate_plan_id: tarifa?.id ?? null, rate_plan_name: tarifa?.name ?? null,
    cleaning_ars: desglose.limpieza ?? null, vat_ars: desglose.iva ?? null, vat_mode: desglose.iva_modo ?? null,
  }).select('code').single()
  if (error) {
    await sb.from('guests').delete().eq('id', huesped.id)
    return { error: mensajeError(error) }
  }
  revalidatePath('/business', 'layout')
  return { ok: `Reserva ${data.code} cargada${total != null ? ` por ${new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(total)}` : ''}.` }
}

export async function editarReserva(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40), room = campo(fd, 'room_id', 40)
  const entrada = campo(fd, 'check_in', 10), salida = campo(fd, 'check_out', 10)
  const adultos = Number(fd.get('adults')), ninos = Number(fd.get('children') || 0)
  let total = num(fd, 'total_ars')
  if (!UUID.test(id) || !UUID.test(room)) return { error: 'Elegí la habitación.' }
  if (!esFecha(entrada) || !esFecha(salida) || salida <= entrada) return { error: 'La salida tiene que ser después de la entrada.' }
  if (!Number.isInteger(adultos) || adultos < 1 || !Number.isInteger(ninos) || ninos < 0) return { error: 'Indicá cuántas personas son.' }
  if (total != null && (isNaN(total) || total < 0)) return { error: 'Revisá el total.' }
  if (total == null || fd.get('recalcular') === 'si') total = await totalSugerido(sb, room, entrada, salida, adultos, ninos)
  const { error } = await sb.from('reservations').update({
    room_id: room, check_in: entrada, check_out: salida, adults: adultos, children: ninos, total_ars: total, notes: campo(fd, 'notes', 2000) || null,
  }).eq('id', id).eq('establishment_id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: 'Reserva actualizada.' }
}

const ESTADOS_VALIDOS = ['pendiente', 'sena_pendiente', 'confirmada', 'parcialmente_pagada', 'pagada', 'check_in', 'finalizada', 'cancelada']

export async function cambiarEstadoReserva(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40), estado = campo(fd, 'status', 30)
  if (!UUID.test(id) || !ESTADOS_VALIDOS.includes(estado)) return { error: 'Estado inválido.' }
  const { data: antes } = await sb.from('reservations').select('status').eq('id', id).eq('establishment_id', est.id).maybeSingle()
  const { error } = await sb.from('reservations').update({ status: estado }).eq('id', id).eq('establishment_id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  // Al confirmar una solicitud o pedir la seña, le mandamos al viajero el resumen por email
  const avisar = (estado === 'confirmada' && antes && ['pendiente', 'sena_pendiente'].includes(antes.status)) || (estado === 'sena_pendiente' && antes?.status === 'pendiente')
  if (avisar) {
    const [{ data: r }, { data: e }] = await Promise.all([
      sb.from('reservations').select('code, lang, guests(email)').eq('id', id).single(),
      sb.from('establishments').select('email').eq('id', est.id).single(),
    ])
    const para = (r?.guests as unknown as { email: string | null } | null)?.email
    const { data: resumen } = r && para ? await sb.rpc('consultar_reserva', { p_code: r.code, p_email: para }) : { data: null }
    const enviado = resumen && para ? await avisarViajero(resumen as ResumenReserva, para, (['es', 'en', 'pt'].includes(r!.lang) ? r!.lang : 'es') as Idioma, e?.email) : false
    if (estado === 'confirmada') return { ok: enviado ? 'Reserva confirmada. Le mandamos al viajero el resumen por email.' : 'Reserva confirmada.' }
    return { ok: enviado ? 'Le mandamos al viajero el enlace para pagar la seña. Cuando la pague, la reserva se actualiza sola.' : 'Reserva en espera de seña. Pasale al viajero el enlace de "Seguí tu reserva" para pagarla.' }
  }
  return { ok: 'Estado actualizado.' }
}

export async function registrarPago(_: Estado, fd: FormData): Promise<Estado> {
  const { sb } = await ctx()
  const id = campo(fd, 'reservation_id', 40)
  const monto = num(fd, 'amount_ars')
  const tipo = campo(fd, 'kind', 10), medio = campo(fd, 'method', 20), dia = campo(fd, 'paid_on', 10)
  if (!UUID.test(id)) return { error: 'Reserva inválida.' }
  if (monto == null || isNaN(monto) || monto <= 0) return { error: 'Escribí el monto cobrado.' }
  if (!['sena', 'saldo', 'pago'].includes(tipo) || !['efectivo', 'transferencia', 'tarjeta', 'mercadopago', 'otro'].includes(medio)) return { error: 'Elegí tipo y medio de pago.' }
  if (!esFecha(dia)) return { error: 'Revisá la fecha del pago.' }
  const { error } = await sb.from('reservation_payments').insert({ reservation_id: id, amount_ars: monto, kind: tipo, method: medio, paid_on: dia, notes: campo(fd, 'notes', 500) || null })
  if (error) return { error: mensajeError(error) }

  // El estado acompaña lo cobrado, salvo que la estadía ya haya empezado o esté cerrada.
  const [{ data: r }, { data: pagos }] = await Promise.all([
    sb.from('reservations').select('status, total_ars').eq('id', id).single(),
    sb.from('reservation_payments').select('amount_ars').eq('reservation_id', id),
  ])
  let aviso = 'Pago registrado.'
  if (r && r.total_ars != null && !['check_in', 'finalizada', 'cancelada'].includes(r.status)) {
    const cobrado = (pagos ?? []).reduce((t, p) => t + Number(p.amount_ars), 0)
    const nuevo = cobrado >= Number(r.total_ars) ? 'pagada' : 'parcialmente_pagada'
    if (nuevo !== r.status) {
      const { error: e2 } = await sb.from('reservations').update({ status: nuevo }).eq('id', id)
      aviso = e2 ? `Pago registrado, pero no pudimos cambiar el estado: ${mensajeError(e2)}` : `Pago registrado. La reserva quedó ${nuevo === 'pagada' ? 'pagada' : 'parcialmente pagada'}.`
    }
  }
  revalidatePath('/business', 'layout')
  return { ok: aviso }
}

// ---------- Calendario ----------

export async function crearBloqueo(_: Estado, fd: FormData): Promise<Estado> {
  const { sb } = await ctx()
  const room = campo(fd, 'room_id', 40), desde = campo(fd, 'starts_on', 10), hasta = campo(fd, 'ends_on', 10)
  if (!UUID.test(room)) return { error: 'Elegí la habitación.' }
  if (!esFecha(desde) || !esFecha(hasta) || hasta <= desde) return { error: 'El bloqueo termina después de que empieza.' }
  const { error } = await sb.from('availability_blocks').insert({ room_id: room, starts_on: desde, ends_on: hasta, reason: campo(fd, 'reason', 120) || null })
  if (error) return { error: mensajeError(error, 'No pudimos bloquear esas fechas.') }
  revalidatePath('/business/calendario')
  return { ok: 'Fechas bloqueadas.' }
}

export async function borrarBloqueo(_: Estado, fd: FormData): Promise<Estado> {
  const { sb } = await ctx()
  const id = campo(fd, 'id', 40)
  if (!UUID.test(id)) return { error: 'Bloqueo inválido.' }
  const { error } = await sb.from('availability_blocks').delete().eq('id', id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/calendario')
  return { ok: 'Bloqueo quitado.' }
}

// ---------- Plan ----------

export async function pedirPlan(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const plan = campo(fd, 'plan', 40)
  // El plan Pro incluye salir en nuestras publicidades: hace falta la autorización para usar fotos, videos y logo
  if (plan === 'pro') {
    if (fd.get('publicidad') !== 'si') return { error: 'Para el plan Pro marcá la autorización para usar tus fotos, videos y logo en nuestras publicidades.' }
    const { error } = await sb.rpc('aceptar_publicidad', { p_org: est.org_id })
    if (error) return { error: mensajeError(error) }
  }
  // Con Mercado Pago configurado, los planes pagos se cobran solos: vamos a su pantalla de pago
  const anual = fd.get('periodo') === 'anual'
  const elegido = (await getPlanes(sb)).find((p) => p.code === plan)
  if (!elegido) return { error: 'Elegí un plan.' }
  const mensual = precioArs(elegido, await getCambio(sb))
  // Brasil: por ahora el plan se paga por PIX y la administración lo activa a mano
  const brasil = est.moneda === 'BRL'
  if (planesMpListo() && mensual > 0 && !brasil) {
    const { data: { user } } = await sb.auth.getUser()
    const email = campo(fd, 'mp_email', 160) || user?.email || ''
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Escribí el email de tu cuenta de Mercado Pago.' }
    // Si ya pagaba otro plan, cancelamos esa renovación para que no se cobren dos
    const { data: previas } = await sb.from('mp_suscripciones').select('id').eq('org_id', est.org_id).eq('estado', 'authorized')
    for (const v of previas ?? []) {
      await cancelarSuscripcion(v.id).catch(() => null)
      await sb.rpc('sus_estado', { p_clave: claveServidor(), p_id: v.id, p_estado: 'cancelled' })
    }
    let enlace: string
    try {
      const monto = anual ? mensual * MESES_ANUAL : mensual
      const s = await crearSuscripcion({ org: est.org_id, plan, nombre: elegido.name, periodo: anual ? 'anual' : 'mensual', monto, email })
      const { error } = await sb.rpc('sus_registrar', { p_clave: claveServidor(), p_org: est.org_id, p_id: s.id, p_plan: plan, p_periodo: anual ? 'anual' : 'mensual', p_monto: monto })
      if (error) return { error: mensajeError(error) }
      enlace = s.init_point!
    } catch (e) {
      console.error('Suscripción de Mercado Pago', e)
      return { error: (e as { status?: number }).status === 400
        ? 'Mercado Pago no reconoce ese email. Usá el mismo email con el que entrás a tu cuenta de Mercado Pago.'
        : 'Mercado Pago no respondió bien. Probá de nuevo en unos minutos.' }
    }
    redirect(enlace)
  }
  // Sin Mercado Pago (o plan gratis): queda como pedido y la administración lo activa
  const periodo = (anual ? 'Pago ANUAL (12 meses al precio de 10)' : 'Pago mensual') + (brasil ? ' · BRASIL: cobrar por PIX en reales' : '')
  const nota = campo(fd, 'notes', 450)
  const { error } = await sb.from('plan_requests').insert({ org_id: est.org_id, plan_code: plan, notes: nota ? `${periodo} · ${nota}` : periodo })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/plan')
  if (brasil && mensual > 0) return { ok: 'Recebemos seu pedido. Te enviamos por WhatsApp ou e-mail os dados para pagar por PIX em reais; quando o pagamento entrar, ativamos o plano. / Recibimos tu pedido: te mandamos los datos para pagar por PIX en reales y lo activamos apenas entre el pago.' }
  return { ok: fd.get('periodo') === 'anual' ? 'Recibimos tu pedido con pago anual: 12 meses al precio de 10. Te contactamos para activarlo.' : 'Recibimos tu pedido. Te contactamos para activarlo y coordinar el pago.' }
}

// ---------- Fotos ----------

const RUTA_FOTO = /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/

export async function registrarFoto(path: string): Promise<Estado> {
  const { sb, est } = await ctx()
  if (typeof path !== 'string' || !RUTA_FOTO.test(path) || !path.startsWith(est.id + '/')) return { error: 'Foto inválida.' }
  const { data: ult } = await sb.from('establishment_photos').select('sort').eq('establishment_id', est.id).order('sort', { ascending: false }).limit(1).maybeSingle()
  const { error } = await sb.from('establishment_photos').insert({ establishment_id: est.id, path, sort: (ult?.sort ?? 0) + 1 })
  if (error) return { error: mensajeError(error, 'No pudimos guardar la foto.') }
  revalidatePath('/business/fotos')
  return { ok: 'Foto guardada.' }
}

export async function borrarFoto(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40)
  if (!UUID.test(id)) return { error: 'Foto inválida.' }
  const { data: foto } = await sb.from('establishment_photos').select('path').eq('id', id).eq('establishment_id', est.id).maybeSingle()
  if (!foto) return { error: 'Esa foto ya no está.' }
  const { error } = await sb.from('establishment_photos').delete().eq('id', id)
  if (error) return { error: mensajeError(error) }
  await sb.storage.from('fotos').remove([foto.path])
  revalidatePath('/business/fotos')
  return { ok: 'Foto borrada.' }
}

// ---------- Videos (tipo reel) ----------

export async function registrarVideo(path: string, caption: string): Promise<Estado> {
  const { sb, est } = await ctx()
  if (typeof path !== 'string' || !RUTA_FOTO.test(path) || !path.startsWith(est.id + '/')) return { error: 'Video inválido.' }
  const texto = typeof caption === 'string' ? caption.trim().slice(0, 140) : ''
  const { data: ult } = await sb.from('establishment_videos').select('sort').eq('establishment_id', est.id).order('sort', { ascending: false }).limit(1).maybeSingle()
  const { error } = await sb.from('establishment_videos').insert({ establishment_id: est.id, path, caption: texto || null, sort: (ult?.sort ?? 0) + 1 })
  if (error) return { error: mensajeError(error, 'No pudimos guardar el video. Revisá tu plan o el cupo de videos.') }
  revalidatePath('/business/videos')
  return { ok: 'Video guardado.' }
}

export async function borrarVideo(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40)
  if (!UUID.test(id)) return { error: 'Video inválido.' }
  const { data: video } = await sb.from('establishment_videos').select('path').eq('id', id).eq('establishment_id', est.id).maybeSingle()
  if (!video) return { error: 'Ese video ya no está.' }
  const { error } = await sb.from('establishment_videos').delete().eq('id', id)
  if (error) return { error: mensajeError(error) }
  await sb.storage.from('videos').remove([video.path])
  revalidatePath('/business/videos')
  return { ok: 'Video borrado.' }
}

export async function fotoDePortada(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40)
  if (!UUID.test(id)) return { error: 'Foto inválida.' }
  const { data: primera } = await sb.from('establishment_photos').select('sort').eq('establishment_id', est.id).order('sort').limit(1).maybeSingle()
  const { error } = await sb.from('establishment_photos').update({ sort: (primera?.sort ?? 0) - 1 }).eq('id', id).eq('establishment_id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/fotos')
  return { ok: 'Es la nueva portada.' }
}

// ---------- Opiniones ----------

export async function responderOpinion(_: Estado, fd: FormData): Promise<Estado> {
  const { sb } = await ctx()
  const id = campo(fd, 'id', 40), texto = campo(fd, 'texto', 1500)
  if (!UUID.test(id)) return { error: 'Opinión inválida.' }
  if (texto.length < 2) return { error: 'Escribí tu respuesta.' }
  const { error } = await sb.rpc('responder_opinion', { p_id: id, p_texto: texto })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/opiniones')
  return { ok: 'Respuesta publicada.' }
}

// ---------- Canales (Booking, Airbnb… por iCal) ----------

export async function agregarCanal(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const room = campo(fd, 'room_id', 40), nombre = campo(fd, 'canal', 40), url = campo(fd, 'ical_url', 1000)
  if (!UUID.test(room)) return { error: 'Elegí la habitación.' }
  if (!CANALES.includes(nombre)) return { error: 'Elegí el canal.' }
  if (!urlSegura(url)) return { error: 'Pegá el enlace de exportación de calendario (iCal) que te da el canal. Empieza con https://' }
  const { data: hab } = await sb.from('rooms').select('id').eq('id', room).eq('establishment_id', est.id).maybeSingle()
  if (!hab) return { error: 'Esa habitación no es de este alojamiento.' }
  const { data, error } = await sb.from('channels').insert({ room_id: room, name: nombre, ical_url: url }).select('id, name, ical_url').single()
  if (error) return { error: error.code === '23505' ? 'Ese calendario ya está conectado a esta habitación.' : mensajeError(error) }
  const r = await sincronizarCanal(sb, data)
  revalidatePath('/business/canales')
  return 'error' in r ? { error: `Conectamos ${nombre}, pero la primera lectura falló: ${r.error}` } : { ok: `${nombre} conectado: trajimos ${r.eventos} ${r.eventos === 1 ? 'fecha ocupada' : 'fechas ocupadas'}.` }
}

export async function sincronizarAhora(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40)
  let q = sb.from('channels').select('id, name, ical_url, rooms!inner(establishment_id)').eq('rooms.establishment_id', est.id)
  if (UUID.test(id)) q = q.eq('id', id)
  const { data } = await q
  if (!data?.length) return { error: 'No hay canales conectados.' }
  let ok = 0, eventos = 0
  const errores: string[] = []
  for (const c of data) {
    const r = await sincronizarCanal(sb, c)
    if ('error' in r) errores.push(`${c.name}: ${r.error}`)
    else { ok++; eventos += r.eventos ?? 0 }
  }
  revalidatePath('/business', 'layout')
  return errores.length ? { error: `Sincronizamos ${ok} de ${data.length}. ${errores.join(' ')}` } : { ok: `Listo: ${ok} ${ok === 1 ? 'calendario actualizado' : 'calendarios actualizados'}, ${eventos} fechas ocupadas en otros canales.` }
}

export async function quitarCanal(_: Estado, fd: FormData): Promise<Estado> {
  const { sb } = await ctx()
  const id = campo(fd, 'id', 40)
  if (!UUID.test(id)) return { error: 'Canal inválido.' }
  const { error } = await sb.from('channels').delete().eq('id', id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: 'Canal desconectado. Sus fechas ya no bloquean tus habitaciones.' }
}

// ---------- Tarifas, promociones, temporadas y descuento RentalMundo ----------

export async function guardarPlanTarifa(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40), nombre = campo(fd, 'name', 60)
  const ajuste = num(fd, 'adjust_pct') ?? 0, minimo = Number(fd.get('min_nights') || 1)
  const reembolsable = fd.get('refundable') !== 'no', dias = num(fd, 'free_cancel_days')
  const tipos = fd.getAll('type_ids').map(String).filter((t) => UUID.test(t))
  if (nombre.length < 2) return { error: 'Poné un nombre a la tarifa (ej.: No reembolsable).' }
  if (isNaN(ajuste) || ajuste < -90 || ajuste > 300) return { error: 'El ajuste va de -90 % a +300 %.' }
  if (!Number.isInteger(minimo) || minimo < 1 || minimo > 60) return { error: 'La estadía mínima va de 1 a 60 noches.' }
  if (dias != null && (!Number.isInteger(dias) || dias < 0 || dias > 365)) return { error: 'Los días de cancelación gratis van de 0 a 365.' }
  const datos = { name: nombre, adjust_pct: ajuste, min_nights: minimo, refundable: reembolsable, free_cancel_days: reembolsable ? dias : null,
    breakfast: fd.get('breakfast') === 'si', type_ids: tipos, active: fd.get('active') !== 'no' }
  const { error } = id
    ? (UUID.test(id) ? await sb.from('rate_plans').update(datos).eq('id', id).eq('establishment_id', est.id) : { error: { message: 'id' } })
    : await sb.from('rate_plans').insert({ ...datos, establishment_id: est.id })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/tarifas')
  return { ok: id ? 'Tarifa actualizada.' : 'Tarifa creada. Ya la ven los viajeros al reservar.' }
}

export async function guardarPromo(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40), tipo = campo(fd, 'kind', 20), nombre = campo(fd, 'name', 60)
  const pct = num(fd, 'pct'), param = num(fd, 'param'), desde = campo(fd, 'starts_on', 10), hasta = campo(fd, 'ends_on', 10)
  if (!['estadia_larga', 'anticipada', 'ultimo_minuto', 'oferta'].includes(tipo)) return { error: 'Elegí el tipo de promoción.' }
  if (nombre.length < 2) return { error: 'Poné un nombre a la promoción.' }
  if (pct == null || isNaN(pct) || pct < 1 || pct > 90) return { error: 'El descuento va de 1 % a 90 %.' }
  if (tipo !== 'oferta' && (param == null || !Number.isInteger(param) || param < 0 || param > 365)) return { error: tipo === 'estadia_larga' ? 'Indicá desde cuántas noches.' : 'Indicá cuántos días.' }
  if ((desde && !esFecha(desde)) || (hasta && !esFecha(hasta)) || (desde && hasta && hasta < desde)) return { error: 'Revisá las fechas de la promoción.' }
  const datos = { kind: tipo, name: nombre, pct, param: tipo === 'oferta' ? null : param, starts_on: desde || null, ends_on: hasta || null, active: fd.get('active') !== 'no' }
  const { error } = id
    ? (UUID.test(id) ? await sb.from('promotions').update(datos).eq('id', id).eq('establishment_id', est.id) : { error: { message: 'id' } })
    : await sb.from('promotions').insert({ ...datos, establishment_id: est.id })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/tarifas')
  return { ok: id ? 'Promoción actualizada.' : 'Promoción creada. Se aplica sola cuando corresponde.' }
}

export async function borrarTarifaOPromo(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const id = campo(fd, 'id', 40), tabla = campo(fd, 'tabla', 20)
  if (!UUID.test(id) || !['rate_plans', 'promotions'].includes(tabla)) return { error: 'Dato inválido.' }
  const { error } = await sb.from(tabla).delete().eq('id', id).eq('establishment_id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/tarifas')
  return { ok: 'Borrado.' }
}

/** Precios por fecha (temporadas y fechas especiales): precio fijo o aumento % sobre el precio base, para un tipo o para todas las habitaciones. */
export async function guardarTemporada(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const tipo = campo(fd, 'type_id', 40), nombre = campo(fd, 'name', 60), desde = campo(fd, 'starts_on', 10), hasta = campo(fd, 'ends_on', 10)
  const modo = fd.get('modo') === 'pct' ? 'pct' : 'fijo'
  const precio = num(fd, 'price_ars'), pct = num(fd, 'pct')
  if (tipo !== 'todas' && !UUID.test(tipo)) return { error: 'Elegí la habitación.' }
  if (nombre.length < 2) return { error: 'Poné un nombre (ej.: Fin de semana largo).' }
  if (!esFecha(desde) || !esFecha(hasta) || hasta <= desde) return { error: 'La fecha "hasta" tiene que ser posterior a "desde".' }
  if (modo === 'fijo' && (precio == null || isNaN(precio) || precio < 0)) return { error: 'Indicá el precio por noche.' }
  if (modo === 'pct' && (pct == null || isNaN(pct) || pct < -90 || pct > 300 || pct === 0)) return { error: 'Indicá el porcentaje (ej.: 30 para subir 30 %, -10 para bajar 10 %).' }
  let q = sb.from('rooms').select('id, base_price_ars').eq('establishment_id', est.id)
  if (tipo !== 'todas') q = q.eq('type_id', tipo)
  const { data: unidades } = await q
  const filas = (unidades ?? []).flatMap((u) => {
    const valor = modo === 'fijo' ? precio! : u.base_price_ars == null ? null : Math.round(Number(u.base_price_ars) * (1 + pct! / 100) / 100) * 100
    return valor == null ? [] : [{ room_id: u.id, name: nombre, starts_on: desde, ends_on: hasta, price_ars: valor }]
  })
  if (!filas.length) return { error: modo === 'pct' ? 'Esas habitaciones no tienen precio base cargado: cargalo en Habitaciones o usá precio fijo.' : 'No encontramos esas habitaciones.' }
  const { error } = await sb.from('room_rates').insert(filas)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/tarifas')
  return { ok: `Listo: precio especial cargado en ${filas.length} ${filas.length === 1 ? 'unidad' : 'unidades'}. Ya se cobra así en tu ficha.` }
}

export async function borrarTemporada(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const tipo = campo(fd, 'type_id', 40), desde = campo(fd, 'starts_on', 10), hasta = campo(fd, 'ends_on', 10)
  if (!UUID.test(tipo) || !esFecha(desde) || !esFecha(hasta)) return { error: 'Dato inválido.' }
  const { data: unidades } = await sb.from('rooms').select('id').eq('establishment_id', est.id).eq('type_id', tipo)
  const { error } = await sb.from('room_rates').delete().in('room_id', (unidades ?? []).map((u) => u.id)).eq('starts_on', desde).eq('ends_on', hasta)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/tarifas')
  return { ok: 'Temporada borrada.' }
}

export async function guardarDescuentoAnda(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const pct = num(fd, 'member_discount_pct') ?? 0, cupo = num(fd, 'member_discount_quota')
  if (isNaN(pct) || pct < 0 || pct > 50) return { error: 'El descuento RentalMundo va de 0 % a 50 %.' }
  if (cupo != null && (!Number.isInteger(cupo) || cupo < 1 || cupo > 1000)) return { error: 'El cupo va de 1 a 1000 reservas por mes (o vacío para sin límite).' }
  const { error } = await sb.from('establishments').update({ member_discount_pct: pct, member_discount_quota: cupo }).eq('id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: pct > 0 ? `Listo: ofrecés ${pct}% a viajeros con cuenta RentalMundo${cupo ? `, ${cupo} reservas por mes` : ''}. Ya aparecés antes en el buscador.` : 'Descuento RentalMundo desactivado.' }
}

export async function aceptarPublicidad(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  if (fd.get('publicidad') !== 'si') return { error: 'Marcá la casilla para autorizar.' }
  const { error } = await sb.rpc('aceptar_publicidad', { p_org: est.org_id })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/plan')
  return { ok: 'Listo: ya podemos sumar tu alojamiento a nuestras publicidades.' }
}

// ---------- Cobro de señas con Mercado Pago ----------

export async function configurarSena(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const pct = Number(fd.get('sena_pct'))
  if (!Number.isInteger(pct) || pct < 10 || pct > 100) return { error: 'La seña va del 10% al 100% del total.' }
  const { error } = await sb.rpc('mp_config', { p_org: est.org_id, p_pct: pct })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/cobros')
  return { ok: `Listo: la seña es el ${pct}% del total de cada reserva.` }
}

export async function desconectarMP(_: Estado): Promise<Estado> {
  const { sb, est } = await ctx()
  const { error } = await sb.rpc('mp_desconectar', { p_org: est.org_id })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: 'Desconectamos tu Mercado Pago. Ya no se pueden pagar señas online.' }
}

// ---------- Denuncias ----------

export async function responderDenuncia(_: Estado, fd: FormData): Promise<Estado> {
  const { sb } = await ctx()
  const id = campo(fd, 'id', 40), texto = campo(fd, 'descargo', 2000)
  if (!UUID.test(id)) return { error: 'Denuncia inválida.' }
  if (texto.length < 10) return { error: 'Contá tu versión (al menos 10 caracteres).' }
  const { error } = await sb.rpc('responder_denuncia', { p_id: id, p_texto: texto })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: 'Recibimos tu respuesta. La administración la tiene en cuenta al revisar.' }
}

/** Corta la renovación automática: el plan sigue hasta el final del período ya pagado. */
export async function cancelarRenovacion(_: Estado): Promise<Estado> {
  const { sb, est } = await ctx()
  const { data: activas } = await sb.from('mp_suscripciones').select('id').eq('org_id', est.org_id).eq('estado', 'authorized')
  if (!activas?.length) return { error: 'No tenés una renovación automática activa.' }
  try {
    for (const v of activas) {
      await cancelarSuscripcion(v.id)
      await sb.rpc('sus_estado', { p_clave: claveServidor(), p_id: v.id, p_estado: 'cancelled' })
    }
  } catch {
    return { error: 'Mercado Pago no respondió. Probá de nuevo o cancelala desde tu cuenta de Mercado Pago.' }
  }
  revalidatePath('/business/plan')
  return { ok: 'Listo: no se va a cobrar más. Tu plan sigue hasta el final del período pagado.' }
}

// ---------- Equipo ----------

const ROLES_EQUIPO = ['admin', 'recepcion', 'limpieza']

export type EstadoInvitacion = { ok?: string; error?: string; enlace?: string; email?: string } | null

export async function invitarEquipo(_: EstadoInvitacion, fd: FormData): Promise<EstadoInvitacion> {
  const { sb, est } = await ctx()
  const email = campo(fd, 'email', 160).toLowerCase(), rol = campo(fd, 'rol', 20)
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Revisá el email.' }
  if (!ROLES_EQUIPO.includes(rol)) return { error: 'Elegí qué va a hacer esa persona.' }
  const { data: token, error } = await sb.rpc('crear_invitacion', { p_org: est.org_id, p_email: email, p_rol: rol })
  if (error) return { error: mensajeError(error) }
  const enlace = `${SITIO}/unirme?t=${token}`
  const enviado = await enviarEmail({
    para: email,
    asunto: `Te invitaron al equipo de ${est.name} en RentalMundo`,
    titulo: `Sumate al equipo de ${est.name}`,
    lineas: ['Te invitaron a usar el panel de RentalMundo para ayudar con el día a día del alojamiento.', 'Entrá o creá tu cuenta con este mismo email y aceptá la invitación. El enlace vence en 7 días.'],
    boton: { texto: 'Aceptar la invitación', url: enlace },
  })
  revalidatePath('/business/equipo')
  return { ok: enviado ? `Le mandamos la invitación a ${email}.` : 'Invitación creada. Mandale este enlace por WhatsApp o email:', enlace, email }
}

export async function cambiarRol(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const usuario = campo(fd, 'usuario', 40), rol = campo(fd, 'rol', 20)
  if (!UUID.test(usuario) || !ROLES_EQUIPO.includes(rol)) return { error: 'Cambio inválido.' }
  const { error } = await sb.rpc('cambiar_rol', { p_org: est.org_id, p_user: usuario, p_rol: rol })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/equipo')
  return { ok: 'Rol actualizado.' }
}

export async function quitarMiembro(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est } = await ctx()
  const usuario = campo(fd, 'usuario', 40)
  if (!UUID.test(usuario)) return { error: 'Persona inválida.' }
  const { error } = await sb.rpc('quitar_miembro', { p_org: est.org_id, p_user: usuario })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/equipo')
  return { ok: 'Listo: ya no tiene acceso al panel.' }
}

export async function cancelarInvitacion(_: Estado, fd: FormData): Promise<Estado> {
  const { sb } = await ctx()
  const id = campo(fd, 'id', 40)
  if (!UUID.test(id)) return { error: 'Invitación inválida.' }
  const { error } = await sb.rpc('cancelar_invitacion', { p_id: id })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/equipo')
  return { ok: 'Invitación cancelada.' }
}

// ---------- Limpieza ----------

export async function marcarLimpieza(_: Estado, fd: FormData): Promise<Estado> {
  const { sb } = await ctx()
  const unidad = campo(fd, 'unidad', 40), estado = campo(fd, 'estado', 20)
  if (!UUID.test(unidad) || !['lista', 'sucia', 'limpiando'].includes(estado)) return { error: 'Estado inválido.' }
  const { error } = await sb.rpc('marcar_limpieza', { p_room: unidad, p_estado: estado })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/limpieza')
  return { ok: estado === 'lista' ? '¡Lista para el próximo huésped!' : 'Actualizado.' }
}

// ---------- Cómo se reciben las reservas online y avisos al celular ----------

export async function guardarConfirmacion(_: Estado, fd: FormData): Promise<Estado> {
  const { sb, est, rol } = await ctx()
  if (rol !== 'owner' && rol !== 'admin') return { error: 'Solo un administrador puede cambiar esto.' }
  const automatica = fd.get('modo') === 'automatica'
  const { error } = await sb.from('establishments').update({ confirmacion_automatica: automatica }).eq('id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
  return { ok: automatica ? 'Listo: las reservas online se confirman solas.' : 'Listo: vas a confirmar cada solicitud.' }
}

const ENDPOINT = /^https:\/\/[^\s]{10,590}$/

/** Este celular recibe avisos de reservas nuevas del alojamiento activo. */
export async function activarAvisos(endpoint: string): Promise<Estado> {
  const { sb, est } = await ctx()
  if (typeof endpoint !== 'string' || !ENDPOINT.test(endpoint)) return { error: 'Este navegador no permite avisos.' }
  const { error } = await sb.rpc('push_activar', { p_org: est.org_id, p_endpoint: endpoint })
  return error ? { error: mensajeError(error, 'No pudimos activar los avisos. Probá de nuevo.') } : { ok: 'Avisos activados en este celular.' }
}

export async function desactivarAvisos(endpoint: string): Promise<Estado> {
  const { sb } = await ctx()
  if (typeof endpoint !== 'string' || !ENDPOINT.test(endpoint)) return { error: 'Dato inválido.' }
  await sb.rpc('push_desactivar', { p_endpoint: endpoint })
  return { ok: 'Avisos desactivados en este celular.' }
}

// ---------- Asistente con IA ----------

/**
 * Guarda lo que el dueño revisó en la vista previa del asistente. Reutiliza las mismas validaciones
 * del formulario de Mi alojamiento y de Habitaciones. Solo publica si el dueño tocó "Publicar".
 */
export async function guardarDesdeIA(_: Estado, fd: FormData): Promise<Estado> {
  let c = await contextoNegocio()
  if (c.est && c.rol !== 'owner' && c.rol !== 'admin') return { error: 'Solo quien administra el alojamiento puede hacer esto.' }
  const sesion = campo(fd, 'sesion', 40)

  // Alta nueva: crea el alojamiento con el mismo procedimiento del formulario de alta (incluye la prueba gratis)
  if (!c.est) {
    if (campo(fd, 'name', 120).length < 2) return { error: 'Falta el nombre del alojamiento.' }
    if (!campo(fd, 'type_code', 40) || !Number(fd.get('province_id')) || !campo(fd, 'city', 80)) return { error: 'Para crear el alojamiento faltan el tipo, la provincia o la ciudad.' }
    const { error } = await c.sb.rpc('crear_mi_alojamiento', {
      p_nombre: campo(fd, 'name', 120), p_tipo: campo(fd, 'type_code', 40),
      p_provincia: Number(fd.get('province_id')), p_ciudad: campo(fd, 'city', 80),
    })
    if (error) return { error: mensajeError(error) }
    c = await contextoNegocio()
    if (!c.est) return { error: 'No pudimos crear el alojamiento. Probá de nuevo.' }
  }

  const ficha = await guardarAlojamiento(null, fd)
  if (ficha?.error) return ficha

  // Tipos de habitación nuevos (los que ya existen con ese nombre no se tocan)
  const avisos: string[] = []
  const nombres = fd.getAll('hab_nombre').map((x) => String(x).trim()).filter(Boolean)
  if (nombres.length) {
    if (!c.tiene('reservas')) avisos.push('Las habitaciones se guardan desde el plan Reservá; las podés cargar después.')
    else {
      const { data: actuales } = await c.sb.from('rooms').select('type_name').eq('establishment_id', c.est.id)
      const ya = new Set((actuales ?? []).map((r) => r.type_name))
      const col = (k: string, i: number) => String(fd.getAll(k)[i] ?? '')
      for (let i = 0; i < nombres.length && i < 20; i++) {
        if (ya.has(nombres[i])) continue
        const t = new FormData()
        t.set('type_name', nombres[i]); t.set('cantidad', col('hab_cantidad', i) || '1'); t.set('capacity', col('hab_capacidad', i))
        t.set('beds', col('hab_camas', i)); t.set('base_price_ars', col('hab_precio', i)); t.set('min_nights', col('hab_minimo', i) || '1')
        t.set('size_m2', col('hab_m2', i)); t.set('description', col('hab_descripcion', i)); t.set('price_mode', 'habitacion')
        const r = await guardarTipo(null, t)
        if (r?.error) avisos.push(`${nombres[i]}: ${r.error}`)
      }
    }
  }

  if (UUID.test(sesion)) await c.sb.from('asistente_sesiones').update({ estado: 'terminada', establishment_id: c.est.id }).eq('id', sesion)

  if (fd.get('accion') === 'publicar') {
    const p = new FormData(); p.set('estado', 'publicado')
    const r = await cambiarPublicacion(null, p)
    if (r?.error) return { error: `Guardamos tu ficha como borrador, pero todavía no se puede publicar: ${r.error}` }
  }
  if (avisos.length) return { error: `Guardamos la ficha. Ojo: ${avisos.join(' ')}` }
  redirect(c.tiene('fotos') ? '/business/fotos?desde=ia' : '/business/alojamiento')
}
