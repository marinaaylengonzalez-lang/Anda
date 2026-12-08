import type { SupabaseClient } from '@supabase/supabase-js'
import { hoyAR, sumarDias } from './formato'

/** Una reserva como se ve en las listas del día (Hoy y Recepción). */
export type ResDia = {
  id: string; code: string; check_in: string; check_out: string; status: string; total_ars: number | null
  adults: number; children: number
  guests: { full_name: string; phone: string | null } | null
  rooms: { name: string; type_name: string } | null
  saldo?: number
}

export const TOMADAS = ['sena_pendiente', 'confirmada', 'parcialmente_pagada', 'pagada', 'check_in', 'finalizada']
const CAMPOS = 'id, code, check_in, check_out, status, total_ars, adults, children, guests(full_name, phone), rooms(name, type_name)'

/** Movimientos del día de un alojamiento: solicitudes, quién entra, quién sale, quién está y las próximas llegadas. */
export async function movimientosDelDia(sb: SupabaseClient, est: string) {
  const hoy = hoyAR()
  const base = () => sb.from('reservations').select(CAMPOS).eq('establishment_id', est)
  const [{ data: prox }, { data: pend }, { data: salen }, { data: estan }] = await Promise.all([
    base().gte('check_in', hoy).lte('check_in', sumarDias(hoy, 7)).in('status', TOMADAS).order('check_in').limit(30),
    base().in('status', ['pendiente', 'sena_pendiente']).order('created_at', { ascending: false }).limit(10),
    base().eq('check_out', hoy).in('status', TOMADAS),
    base().lt('check_in', hoy).gt('check_out', hoy).in('status', TOMADAS).order('check_out'),
  ])
  // Saldo por cobrar de cada llegada (total menos lo ya registrado)
  const proximas = (prox ?? []) as unknown as ResDia[]
  const ids = proximas.map((r) => r.id)
  const { data: cobros } = ids.length ? await sb.from('reservation_payments').select('reservation_id, amount_ars').in('reservation_id', ids) : { data: [] }
  for (const r of proximas) {
    const pagado = (cobros ?? []).filter((c) => c.reservation_id === r.id).reduce((t, c) => t + Number(c.amount_ars), 0)
    r.saldo = r.total_ars != null ? Math.max(Number(r.total_ars) - pagado, 0) : undefined
  }
  return {
    pendientes: (pend ?? []) as unknown as ResDia[],
    entranHoy: proximas.filter((r) => r.check_in === hoy),
    salenHoy: (salen ?? []) as unknown as ResDia[],
    enCasa: (estan ?? []) as unknown as ResDia[],
    manana: proximas.filter((r) => r.check_in === sumarDias(hoy, 1)),
    llegadas: proximas.filter((r) => r.check_in > hoy),
  }
}
