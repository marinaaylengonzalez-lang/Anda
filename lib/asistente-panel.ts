// Asistente del panel: entiende lo que pide el dueño y hace los cambios usando las MISMAS acciones de los formularios
// (mismas validaciones y permisos de la base). Nunca toca pagos de planes, equipo ni datos de cobro.
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  cambiarEstadoReserva, cambiarPublicacion, crearBloqueo, borrarBloqueo, crearReservaManual,
  guardarAlojamiento, guardarTemporada, guardarTipo,
} from '@/app/business/acciones'
import { buscarProvincia } from './asistente'
import { CANCELACION } from './idioma-textos'
import { SERVICIOS } from './datos'
import { hoyAR, sumarDias } from './formato'

type Est = { id: string; org_id: string; name: string; status: string; moneda: string; slug: string }
type Ctx = { sb: SupabaseClient; est: Est; tiene: (f: string) => boolean; planNombre: string; provincias: { id: number; name: string; pais: string }[] }

const fd = (o: Record<string, unknown>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) {
    if (v == null || v === false) continue
    if (Array.isArray(v)) v.forEach((x) => f.append(k, String(x)))
    else f.set(k, v === true ? 'si' : String(v))
  }
  return f
}
const resultado = (r: { ok?: string; error?: string } | null) => (r?.error ? { error: r.error } : { ok: r?.ok ?? 'Hecho.' })

/** Foto actual del alojamiento para que la IA sepa qué hay y pueda diagnosticar problemas. */
export async function resumen(c: Ctx) {
  const hoy = hoyAR()
  const [{ data: e }, { data: salas }, { data: reservas }, { data: bloqueos }, { count: fotos }] = await Promise.all([
    c.sb.from('establishments').select('name, type_code, province_id, city, address, description, amenities, whatsapp, phone, email, website, check_in_time, check_out_time, cancel_policy, policies, cleaning_fee_ars, vat_mode, kids_free_under, lat, lng, cover_url, status').eq('id', c.est.id).single(),
    c.sb.from('rooms').select('id, name, type_id, type_name, capacity, beds, base_price_ars, min_nights, active').eq('establishment_id', c.est.id).order('type_name'),
    c.sb.from('reservations').select('id, code, room_id, check_in, check_out, adults, children, status, total_ars, guests(full_name)').eq('establishment_id', c.est.id).gte('check_out', hoy).lte('check_in', sumarDias(hoy, 90)).order('check_in').limit(40),
    c.sb.from('availability_blocks').select('id, room_id, starts_on, ends_on, reason, rooms!inner(establishment_id)').eq('rooms.establishment_id', c.est.id).gte('ends_on', hoy).order('starts_on').limit(40),
    c.sb.from('establishment_photos').select('id', { count: 'exact', head: true }).eq('establishment_id', c.est.id),
  ])
  const tipos = new Map<string, { type_id: string; nombre: string; capacidad: number; camas: string | null; precio_noche: number | null; noches_min: number; unidades: { id: string; nombre: string }[] }>()
  for (const r of salas ?? []) {
    const t = tipos.get(r.type_id) ?? { type_id: r.type_id, nombre: r.type_name ?? r.name, capacidad: r.capacity, camas: r.beds, precio_noche: r.base_price_ars, noches_min: r.min_nights, unidades: [] as { id: string; nombre: string }[] }
    t.unidades.push({ id: r.id, nombre: r.name })
    tipos.set(r.type_id, t)
  }
  const problemas: string[] = []
  if (!e?.type_code || !e?.province_id || !e?.city) problemas.push('Faltan tipo, provincia o ciudad: sin eso no se puede publicar.')
  if ((e?.description?.length ?? 0) < 40) problemas.push('La descripción tiene menos de 40 caracteres: no se puede publicar.')
  if (!e?.whatsapp) problemas.push('No hay WhatsApp cargado.')
  if (!fotos && !e?.cover_url) problemas.push('No tiene fotos ni portada.')
  if (e?.lat == null) problemas.push('No marcó la ubicación en el mapa (no aparece en el mapa de resultados).')
  if (!salas?.length) problemas.push('No tiene habitaciones cargadas: no recibe reservas online ni muestra precio.')
  else if (salas.every((s) => s.base_price_ars == null)) problemas.push('Ninguna habitación tiene precio por noche.')
  if (c.est.status !== 'publicado') problemas.push(c.est.status === 'suspendido' ? 'Está suspendido por RentalMundo (ver Denuncias).' : 'Está en borrador: no aparece en el buscador.')
  return {
    hoy, plan: c.planNombre, moneda: c.est.moneda, estado: c.est.status, ficha_publica: `/alojamiento/${c.est.slug}`,
    ficha: e, fotos: fotos ?? 0, habitaciones: [...tipos.values()],
    reservas_proximas: (reservas ?? []).map((r) => ({ id: r.id, codigo: r.code, unidad: salas?.find((s) => s.id === r.room_id)?.name, entrada: r.check_in, salida: r.check_out, personas: r.adults + r.children, estado: r.status, total: r.total_ars, huesped: (r.guests as unknown as { full_name: string } | null)?.full_name })),
    bloqueos: (bloqueos ?? []).map((b) => ({ id: b.id, unidad: salas?.find((s) => s.id === b.room_id)?.name, desde: b.starts_on, hasta: b.ends_on, motivo: b.reason })),
    problemas,
  }
}

export const HERRAMIENTAS = [
  { type: 'function', function: { name: 'ver_mi_alojamiento', description: 'Datos actuales: ficha, habitaciones (con ids), reservas y bloqueos de los próximos 90 días y problemas detectados. Usala antes de cambiar algo o para diagnosticar.', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'actualizar_ficha', description: 'Cambia datos de la ficha. Mandá solo los campos que cambian.', parameters: { type: 'object', properties: {
    name: { type: 'string' }, provincia: { type: 'string' }, city: { type: 'string' }, address: { type: 'string' }, postal_code: { type: 'string' },
    description: { type: 'string' }, policies: { type: 'string' }, whatsapp: { type: 'string', description: 'Con código de país, ej. 5493757123456' },
    phone: { type: 'string' }, email: { type: 'string' }, website: { type: 'string' },
    check_in_time: { type: 'string', description: 'HH:MM' }, check_out_time: { type: 'string', description: 'HH:MM' },
    cancel_policy: { type: 'string', enum: Object.keys(CANCELACION) }, kids_free_under: { type: 'integer' }, cleaning_fee_ars: { type: 'number' },
    vat_mode: { type: 'string', enum: ['incluido', 'mas_iva', 'no_aplica'] },
    agregar_servicios: { type: 'array', items: { type: 'string' } }, quitar_servicios: { type: 'array', items: { type: 'string' } },
  } } } },
  { type: 'function', function: { name: 'guardar_tipo_habitacion', description: 'Crea un tipo de habitación nuevo (sin type_id) o cambia uno existente (con type_id): precio por noche, capacidad, camas, cantidad, estadía mínima.', parameters: { type: 'object', properties: {
    type_id: { type: 'string' }, type_name: { type: 'string' }, cantidad: { type: 'integer' }, capacity: { type: 'integer' }, beds: { type: 'string' },
    base_price_ars: { type: 'number', description: 'Precio por noche por unidad, en la moneda del alojamiento' }, min_nights: { type: 'integer' }, description: { type: 'string' },
  } } } },
  { type: 'function', function: { name: 'bloquear_fechas', description: 'Cierra fechas en el calendario (no se pueden reservar). La salida es el día en que se libera.', parameters: { type: 'object', properties: {
    unidades: { type: 'array', items: { type: 'string' }, description: 'ids de unidades; vacío = todas' }, desde: { type: 'string', description: 'AAAA-MM-DD' }, hasta: { type: 'string', description: 'AAAA-MM-DD, día en que se libera' }, motivo: { type: 'string' },
  }, required: ['desde', 'hasta'] } } },
  { type: 'function', function: { name: 'quitar_bloqueo', description: 'Libera un bloqueo del calendario por su id.', parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } } },
  { type: 'function', function: { name: 'precio_por_fechas', description: 'Precio especial por fechas (temporada, finde largo): precio fijo por noche o porcentaje sobre el precio base.', parameters: { type: 'object', properties: {
    type_id: { type: 'string', description: 'id del tipo o "todas"' }, nombre: { type: 'string' }, desde: { type: 'string' }, hasta: { type: 'string' },
    precio: { type: 'number' }, porcentaje: { type: 'number', description: 'Ej. 30 sube 30 %, -10 baja 10 %' },
  }, required: ['type_id', 'nombre', 'desde', 'hasta'] } } },
  { type: 'function', function: { name: 'cargar_reserva', description: 'Carga una reserva que llegó por WhatsApp, teléfono u otro medio.', parameters: { type: 'object', properties: {
    room_id: { type: 'string' }, entrada: { type: 'string' }, salida: { type: 'string' }, adultos: { type: 'integer' }, ninos: { type: 'integer' },
    nombre: { type: 'string' }, telefono: { type: 'string' }, email: { type: 'string' }, total: { type: 'number', description: 'Vacío = se calcula con tus precios' },
    estado: { type: 'string', enum: ['pendiente', 'sena_pendiente', 'confirmada'] }, origen: { type: 'string', enum: ['whatsapp', 'telefono', 'manual', 'otro'] }, notas: { type: 'string' },
  }, required: ['room_id', 'entrada', 'salida', 'adultos', 'nombre'] } } },
  { type: 'function', function: { name: 'cambiar_estado_reserva', description: 'Confirma, cancela o cambia el estado de una reserva por su id.', parameters: { type: 'object', properties: {
    id: { type: 'string' }, estado: { type: 'string', enum: ['pendiente', 'sena_pendiente', 'confirmada', 'parcialmente_pagada', 'pagada', 'check_in', 'finalizada', 'cancelada'] },
  }, required: ['id', 'estado'] } } },
  { type: 'function', function: { name: 'publicar', description: 'Publica el alojamiento en el buscador (true) o lo pasa a borrador (false).', parameters: { type: 'object', properties: { publicar: { type: 'boolean' } }, required: ['publicar'] } } },
]

/** Ejecuta una herramienta. Devuelve lo que pasó (ok o error con el mismo mensaje que vería en el formulario). */
export async function ejecutar(c: Ctx, nombre: string, a: Record<string, unknown>): Promise<Record<string, unknown>> {
  const s = (k: string, max = 200) => (typeof a[k] === 'string' ? (a[k] as string).trim().slice(0, max) : undefined)
  switch (nombre) {
    case 'ver_mi_alojamiento': return resumen(c)

    case 'actualizar_ficha': {
      const { data: e } = await c.sb.from('establishments').select('*').eq('id', c.est.id).single()
      if (!e) return { error: 'No encontré el alojamiento.' }
      let servicios: string[] = e.amenities ?? []
      const agregar = Array.isArray(a.agregar_servicios) ? a.agregar_servicios.map(String) : []
      const quitar = Array.isArray(a.quitar_servicios) ? a.quitar_servicios.map((x) => String(x).toLowerCase()) : []
      servicios = [...new Set([...servicios, ...agregar.map((x) => SERVICIOS.find((sv) => sv.toLowerCase() === x.toLowerCase()) ?? x.slice(0, 40))])].filter((x) => !quitar.includes(x.toLowerCase()))
      const prov = s('provincia') ? buscarProvincia(s('provincia')!, c.provincias) : undefined
      if (s('provincia') && !prov) return { error: `No encontré la provincia "${s('provincia')}".` }
      const v = (k: string) => (a[k] !== undefined && a[k] !== null && a[k] !== '' ? a[k] : e[k])
      const r = await guardarAlojamiento(null, fd({
        name: v('name'), type_code: e.type_code, province_id: prov?.id ?? e.province_id, city: v('city'), address: v('address'), postal_code: v('postal_code'),
        lat: e.lat, lng: e.lng, description: v('description'), policies: v('policies'), whatsapp: v('whatsapp'), phone: v('phone'), email: v('email'),
        website: (() => { const w = v('website') as string | null; return w && !/^https?:\/\//i.test(w) ? `https://${w}` : w })(),
        cover_url: e.cover_url, check_in_time: (v('check_in_time') as string | null)?.slice(0, 5), check_out_time: (v('check_out_time') as string | null)?.slice(0, 5),
        kids_free_under: v('kids_free_under'), vat_mode: v('vat_mode'), cleaning_fee_ars: v('cleaning_fee_ars'), foreign_vat_refund: e.foreign_vat_refund,
        cancel_policy: v('cancel_policy'), amenities: servicios,
      }))
      return resultado(r)
    }

    case 'guardar_tipo_habitacion': {
      const id = s('type_id', 40)
      let actual: Record<string, unknown> = {}, unidades: string[] = []
      if (id) {
        const { data } = await c.sb.from('rooms').select('name, type_name, capacity, beds, base_price_ars, min_nights, description, size_m2, price_mode, included_guests, extra_person_ars, room_amenities, active').eq('establishment_id', c.est.id).eq('type_id', id)
        if (!data?.length) return { error: 'No encontré ese tipo de habitación.' }
        actual = data[0]; unidades = data.map((u) => u.name)
      }
      const v = (k: string, d?: unknown) => (a[k] !== undefined && a[k] !== null && a[k] !== '' ? a[k] : actual[k] ?? d)
      const cantidad = Number(a.cantidad ?? unidades.length ?? 1) || 1
      const r = await guardarTipo(null, fd({
        type_id: id, type_name: v('type_name'), cantidad, capacity: v('capacity'), beds: v('beds'), base_price_ars: v('base_price_ars'),
        min_nights: v('min_nights', 1), description: v('description'), size_m2: actual.size_m2, price_mode: actual.price_mode ?? 'habitacion',
        included_guests: actual.included_guests, extra_person_ars: actual.extra_person_ars, room_amenities: actual.room_amenities ?? [],
        active: actual.active === false ? 'no' : undefined,
        // Al cambiar un tipo existente se conservan los nombres de sus unidades (así no se borra ninguna con reservas)
        unidades: unidades.length ? unidades.join('\n') : undefined,
      }))
      return resultado(r)
    }

    case 'bloquear_fechas': {
      let ids = Array.isArray(a.unidades) ? a.unidades.map(String) : []
      if (!ids.length) {
        const { data } = await c.sb.from('rooms').select('id').eq('establishment_id', c.est.id).eq('active', true)
        ids = (data ?? []).map((r) => r.id)
      }
      if (!ids.length) return { error: 'No hay habitaciones cargadas para bloquear.' }
      const errores: string[] = []
      for (const id of ids.slice(0, 60)) {
        const r = await crearBloqueo(null, fd({ room_id: id, starts_on: s('desde', 10), ends_on: s('hasta', 10), reason: s('motivo', 120) }))
        if (r?.error) errores.push(r.error)
      }
      return errores.length ? { error: [...new Set(errores)].join(' '), bloqueadas: ids.length - errores.length } : { ok: `Fechas bloqueadas en ${ids.length} ${ids.length === 1 ? 'unidad' : 'unidades'}.` }
    }
    case 'quitar_bloqueo': return resultado(await borrarBloqueo(null, fd({ id: s('id', 40) })))
    case 'precio_por_fechas': {
      const pct = a.porcentaje != null && a.porcentaje !== '' ? Number(a.porcentaje) : null
      return resultado(await guardarTemporada(null, fd({ type_id: s('type_id', 40), name: s('nombre', 60), starts_on: s('desde', 10), ends_on: s('hasta', 10), modo: pct != null ? 'pct' : 'fijo', price_ars: a.precio, pct })))
    }
    case 'cargar_reserva':
      return resultado(await crearReservaManual(null, fd({
        room_id: s('room_id', 40), check_in: s('entrada', 10), check_out: s('salida', 10), adults: a.adultos, children: a.ninos ?? 0,
        guest_name: s('nombre', 120), guest_phone: s('telefono', 25), guest_email: s('email', 160), total_ars: a.total,
        status: s('estado', 30) ?? 'confirmada', source: s('origen', 20) ?? 'whatsapp', notes: s('notas', 2000),
      })))
    case 'cambiar_estado_reserva': return resultado(await cambiarEstadoReserva(null, fd({ id: s('id', 40), status: s('estado', 30) })))
    case 'publicar': return resultado(await cambiarPublicacion(null, fd({ estado: a.publicar === true ? 'publicado' : 'borrador' })))
  }
  return { error: 'Herramienta desconocida.' }
}

export function instrucciones(c: Ctx, pt: boolean) {
  return `Sos el asistente de RentalMundo dentro del panel de "${c.est.name}". ${pt ? 'Respondé en portugués de Brasil.' : 'Respondé en español rioplatense (vos).'} Breve, claro y amable, sin markdown ni listas largas.
Podés: responder cómo se hace algo, diagnosticar problemas (usá ver_mi_alojamiento) y HACER los cambios con las herramientas: ficha, servicios, horarios, habitaciones y precios, precios por fecha, bloquear o liberar fechas, cargar reservas, cambiar su estado y publicar.
Reglas:
- Si el pedido es claro, hacelo directamente y contá en una frase qué cambiaste. Antes de cambiar habitaciones, reservas o bloqueos, mirá los ids con ver_mi_alojamiento.
- Pedí confirmación antes de cancelar una reserva, quitar bloqueos o despublicar.
- Nunca inventes datos (precios, servicios, fechas). Si falta algo, preguntá.
- Si una herramienta devuelve error, explicalo simple y decí cómo resolverlo (por ejemplo, si el plan no incluye la función).
- No podés cambiar el plan, el equipo, los cobros con Mercado Pago ni subir fotos: para eso indicá la sección del menú.
- Fechas: hoy es ${hoyAR()}. Convertí "este finde", "del 3 al 5" a AAAA-MM-DD en el futuro.
Menú del panel: Hoy (/business), Reservas (/business/reservas), Calendario (/business/calendario), Huéspedes (/business/huespedes), Cobrar señas (/business/cobros), Datos y servicios (/business/alojamiento), Habitaciones (/business/habitaciones), Fotos (/business/fotos), Videos (/business/videos), Precios por fecha y promos (/business/tarifas), Booking y Airbnb (/business/canales), Estadísticas (/business/estadisticas), Opiniones (/business/opiniones), Equipo (/business/equipo), Mi plan (/business/plan).
Plan actual: ${c.planNombre}. Moneda: ${c.est.moneda}. Servicios sugeridos: ${SERVICIOS.join(', ')}.`
}
