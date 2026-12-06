'use server'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { contextoNegocio, COOKIE_EST } from '@/lib/negocio'
import { supabaseServidor } from '@/lib/supabase'
import { campo, esFecha } from '@/lib/formato'
import { mensajeError, type Estado } from '@/lib/errores'
import { totalSugerido } from '@/lib/reservas'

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
  return { ok: estado === 'publicado' ? 'Tu alojamiento ya aparece en ANDÁ.' : 'Tu alojamiento dejó de mostrarse en ANDÁ.' }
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
  const unidades = [...new Set(String(fd.get('unidades') ?? '').split('\n').map((x) => x.trim().slice(0, 80)).filter(Boolean))]
  if (nombre.length < 1) return { error: 'Poné un nombre al tipo de habitación.' }
  if (unidades.length < 1) return { error: 'Escribí al menos una unidad (una por línea).' }
  if (unidades.length > 60) return { error: 'Hasta 60 unidades por tipo.' }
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
  if (!UUID.test(room)) return { error: 'Elegí la habitación.' }
  if (!esFecha(entrada) || !esFecha(salida) || salida <= entrada) return { error: 'La salida tiene que ser después de la entrada.' }
  if (!Number.isInteger(adultos) || adultos < 1 || !Number.isInteger(ninos) || ninos < 0) return { error: 'Indicá cuántas personas son.' }
  if (nombre.length < 2) return { error: 'Escribí el nombre del huésped.' }
  if (total != null && (isNaN(total) || total < 0)) return { error: 'Revisá el total.' }
  if (!['pendiente', 'sena_pendiente', 'confirmada'].includes(estado)) return { error: 'Elegí el estado inicial.' }
  if (!['manual', 'whatsapp', 'telefono', 'otro'].includes(origen)) return { error: 'Elegí por dónde llegó la reserva.' }
  if (total == null) total = await totalSugerido(sb, room, entrada, salida, adultos, ninos)

  const { data: huesped, error: e1 } = await sb.from('guests').insert({
    establishment_id: est.id, full_name: nombre, email: campo(fd, 'guest_email', 160).toLowerCase() || null,
    phone: campo(fd, 'guest_phone', 25) || null, country: campo(fd, 'guest_country', 60) || null,
  }).select('id').single()
  if (e1) return { error: mensajeError(e1) }
  const { data, error } = await sb.from('reservations').insert({
    establishment_id: est.id, room_id: room, guest_id: huesped.id, check_in: entrada, check_out: salida,
    adults: adultos, children: ninos, status: estado, source: origen, total_ars: total, notes: campo(fd, 'notes', 2000) || null,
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
  const { error } = await sb.from('reservations').update({ status: estado }).eq('id', id).eq('establishment_id', est.id)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business', 'layout')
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
  const { error } = await sb.from('plan_requests').insert({ org_id: est.org_id, plan_code: plan, notes: campo(fd, 'notes', 500) || null })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/business/plan')
  return { ok: 'Recibimos tu pedido. Te contactamos para activarlo y coordinar el pago.' }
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
