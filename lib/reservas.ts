import type { SupabaseClient } from '@supabase/supabase-js'

export type ModoPrecio = 'habitacion' | 'persona' | 'base_extra'
type Hab = { id: string; name: string; capacity: number; base_price_ars: number | null }

/** Total de una estadía calculado por la base (tarifas de temporada, modo de cobro y niños sin cargo). Null si falta precio. */
export async function totalSugerido(sb: SupabaseClient, room: string, entrada: string, salida: string, adultos = 1, ninos = 0, plan: string | null = null) {
  const { data } = await sb.rpc('precio_estadia', { p_room: room, p_in: entrada, p_out: salida, p_adultos: adultos, p_ninos: ninos, p_plan: plan })
  return data == null ? null : Number(data)
}

/** Habitaciones activas libres entre dos fechas, con el total para esa cantidad de personas. `excluir` ignora una reserva (al editarla). */
export async function disponibles(sb: SupabaseClient, est: string, entrada: string, salida: string, personas = 1, excluir?: string) {
  const [{ data: habs }, { data: ocupadas }, { data: bloqueos }, { data: externos }] = await Promise.all([
    sb.from('rooms').select('id, name, capacity, base_price_ars').eq('establishment_id', est).eq('active', true).gte('capacity', personas).order('name'),
    sb.from('reservations').select('id, room_id').eq('establishment_id', est).not('status', 'in', '(pendiente,cancelada)').lt('check_in', salida).gt('check_out', entrada),
    sb.from('availability_blocks').select('room_id, rooms!inner(establishment_id)').eq('rooms.establishment_id', est).lt('starts_on', salida).gt('ends_on', entrada),
    sb.from('channel_events').select('room_id, rooms!inner(establishment_id)').eq('rooms.establishment_id', est).lt('starts_on', salida).gt('ends_on', entrada),
  ])
  const tomadas = new Set([...(ocupadas ?? []).filter((r) => r.id !== excluir).map((r) => r.room_id), ...(bloqueos ?? []).map((b) => b.room_id), ...(externos ?? []).map((b) => b.room_id)])
  const libres = ((habs ?? []) as Hab[]).filter((h) => !tomadas.has(h.id))
  return Promise.all(libres.map(async (h) => ({ ...h, total: await totalSugerido(sb, h.id, entrada, salida, personas, 0) })))
}

/** Texto corto de cómo cobra una habitación, para la ficha y el panel. */
export function textoPrecio(h: { price: number | null; modo?: ModoPrecio; incluidas?: number; extra?: number | null }, ars: (n: number) => string) {
  if (h.price == null) return 'Consultar'
  if (h.modo === 'persona') return `${ars(h.price)} por persona por noche`
  if (h.modo === 'base_extra') return `${ars(h.price)} por noche hasta ${h.incluidas} ${h.incluidas === 1 ? 'persona' : 'personas'}${h.extra ? ` · ${ars(h.extra)} por persona adicional` : ''}`
  return `${ars(h.price)} por noche`
}
