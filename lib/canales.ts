import type { SupabaseClient } from '@supabase/supabase-js'
import { leerIcal } from './ical'

export const CANALES = ['Booking.com', 'Airbnb', 'Expedia', 'Vrbo', 'Despegar', 'Google', 'Hostelworld', 'Otro']

/** Solo enlaces https a un dominio (nada de IPs ni direcciones internas). */
export function urlSegura(u: string) {
  try {
    const url = new URL(u)
    const host = url.hostname.toLowerCase()
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || /^[\d.]+$/.test(host) || host.includes(':') || !host.includes('.')) return false
    return true
  } catch { return false }
}

/** Baja el calendario de un canal y guarda sus fechas ocupadas. Devuelve la cantidad de eventos o un error legible. */
export async function sincronizarCanal(sb: SupabaseClient, canal: { id: string; name: string; ical_url: string }, clave?: string) {
  let error: string | null = null, eventos: ReturnType<typeof leerIcal> = []
  if (!urlSegura(canal.ical_url)) error = 'El enlace no es válido.'
  else {
    try {
      const r = await fetch(canal.ical_url, { signal: AbortSignal.timeout(15000), redirect: 'follow', headers: { 'User-Agent': 'RentalMundo-calendario/1.0' }, cache: 'no-store' })
      if (!r.ok) error = `El canal respondió ${r.status}. Revisá el enlace.`
      else {
        const texto = (await r.text()).slice(0, 2_000_000)
        if (!texto.includes('BEGIN:VCALENDAR')) error = 'El enlace no es un calendario iCal.'
        // Airbnb exporta como "Not available" también los bloqueos que importa de otros canales: no los traemos para no duplicar.
        else eventos = leerIcal(texto, /^airbnb/i.test(canal.name) ? /not available/i : undefined)
      }
    } catch { error = 'No pudimos conectar con el canal. Probá de nuevo más tarde.' }
  }
  const { data, error: e2 } = await sb.rpc('guardar_eventos_canal', { p_canal: canal.id, p_eventos: error ? [] : eventos, p_error: error, p_clave: clave ?? null })
  return e2 ? { error: e2.message } : error ? { error } : { eventos: Number(data) }
}
