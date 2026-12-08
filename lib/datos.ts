import type { SupabaseClient } from '@supabase/supabase-js'

export type Plan = {
  code: string
  name: string
  tagline: string | null
  usd_price: number
  ars_price: number | null
  max_establishments: number
  max_photos: number | null
  max_videos: number | null
  max_users: number | null
  features: string[]
  sort: number
  rank: number
}

export type Cambio = { ars_per_usd: number; source: string; valid_on: string } | null

export async function getPlanes(sb: SupabaseClient): Promise<Plan[]> {
  const { data } = await sb.from('subscription_plans').select('*').eq('active', true).order('sort')
  return (data ?? []) as Plan[]
}

export async function getCambio(sb: SupabaseClient): Promise<Cambio> {
  const { data } = await sb
    .from('exchange_rates')
    .select('ars_per_usd, source, valid_on')
    .order('valid_on', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data ? { ...data, ars_per_usd: Number(data.ars_per_usd) } : null
}

export async function getProvincias(sb: SupabaseClient) {
  const { data } = await sb.from('provinces').select('id, name, slug, pais').order('pais').order('name')
  return (data ?? []) as { id: number; name: string; slug: string; pais: string }[]
}

export async function getTipos(sb: SupabaseClient) {
  const { data } = await sb.from('establishment_types').select('code, name').eq('active', true).order('sort')
  return (data ?? []) as { code: string; name: string }[]
}

/** Primer plan (el más barato) que incluye una función. Sale de la base, no está escrito a mano. */
export const planQueIncluye = (planes: Plan[], funcion: string) => planes.find((p) => p.features.includes(funcion)) ?? null

/** Precio mensual en pesos: fijo si está cargado; si no, el de referencia en dólares por el cambio. */
export const precioArs = (p: Plan, cambio?: Cambio) =>
  p.ars_price != null ? Number(p.ars_price) : cambio ? Math.round(Number(p.usd_price) * cambio.ars_per_usd) : 0

/** Suma la moneda (pesos o reales) a una lista de alojamientos por su slug, para mostrar bien los precios. */
export async function conMoneda<T extends { slug: string }>(sb: SupabaseClient, filas: T[]): Promise<(T & { moneda?: string })[]> {
  if (!filas.length) return filas
  const { data } = await sb.from('establishments').select('slug, moneda').in('slug', filas.map((f) => f.slug))
  const m = new Map((data ?? []).map((x) => [x.slug as string, x.moneda as string]))
  return filas.map((f) => ({ ...f, moneda: m.get(f.slug) ?? 'ARS' }))
}

/** Servicios que se ofrecen como casillas en la ficha (el dueño puede sumar otros). */
export const SERVICIOS = ['Wi-Fi', 'Desayuno', 'Piscina', 'Estacionamiento', 'Aire acondicionado', 'Calefacción', 'Admite mascotas', 'Accesible', 'Cocina', 'Parrilla', 'Ropa de cama', 'Toallas', 'TV', 'Lavarropas', 'Recepción 24 h', 'Traslados', 'Vista al lago', 'Vista a la montaña', 'Cerca de la playa', 'Jardín']
