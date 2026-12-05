import type { SupabaseClient } from '@supabase/supabase-js'
import { sumarDias } from './formato'

type Hab = { id: string; name: string; capacity: number; base_price_ars: number | null }
type Tarifa = { room_id: string; starts_on: string; ends_on: string; price_ars: number }

/** Precio de una estadía: cada noche usa la tarifa de temporada que la cubra, o el precio base. Null si falta precio. */
export function cotizar(hab: Hab, tarifas: Tarifa[], entrada: string, salida: string) {
  let total = 0
  for (let d = entrada; d < salida; d = sumarDias(d, 1)) {
    const t = tarifas.find((r) => r.room_id === hab.id && r.starts_on <= d && d < r.ends_on)
    const precio = t ? Number(t.price_ars) : hab.base_price_ars
    if (precio == null) return null
    total += Number(precio)
  }
  return total
}

/** Habitaciones activas libres entre dos fechas, con su precio. `excluir` ignora una reserva (al editarla). */
export async function disponibles(sb: SupabaseClient, est: string, entrada: string, salida: string, personas = 1, excluir?: string) {
  const [{ data: habs }, { data: ocupadas }, { data: bloqueos }, { data: tarifas }] = await Promise.all([
    sb.from('rooms').select('id, name, capacity, base_price_ars').eq('establishment_id', est).eq('active', true).gte('capacity', personas).order('name'),
    sb.from('reservations').select('id, room_id').eq('establishment_id', est).not('status', 'in', '(pendiente,cancelada)').lt('check_in', salida).gt('check_out', entrada),
    sb.from('availability_blocks').select('room_id, rooms!inner(establishment_id)').eq('rooms.establishment_id', est).lt('starts_on', salida).gt('ends_on', entrada),
    sb.from('room_rates').select('room_id, starts_on, ends_on, price_ars, rooms!inner(establishment_id)').eq('rooms.establishment_id', est).lt('starts_on', salida).gt('ends_on', entrada),
  ])
  const tomadas = new Set([...(ocupadas ?? []).filter((r) => r.id !== excluir).map((r) => r.room_id), ...(bloqueos ?? []).map((b) => b.room_id)])
  return ((habs ?? []) as Hab[]).filter((h) => !tomadas.has(h.id)).map((h) => ({ ...h, total: cotizar(h, (tarifas ?? []) as Tarifa[], entrada, salida) }))
}

/** Total sugerido para una habitación puntual. */
export async function totalSugerido(sb: SupabaseClient, room: string, entrada: string, salida: string) {
  const [{ data: hab }, { data: tarifas }] = await Promise.all([
    sb.from('rooms').select('id, name, capacity, base_price_ars').eq('id', room).maybeSingle(),
    sb.from('room_rates').select('room_id, starts_on, ends_on, price_ars').eq('room_id', room).lt('starts_on', salida).gt('ends_on', entrada),
  ])
  return hab ? cotizar(hab as Hab, (tarifas ?? []) as Tarifa[], entrada, salida) : null
}
