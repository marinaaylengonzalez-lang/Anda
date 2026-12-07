import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { enIdioma, SITIO } from '@/lib/seo'

// Se arma en cada pedido (con caché de 1 hora), no durante la compilación.
export const dynamic = 'force-dynamic'
export const revalidate = 3600

type Est = { slug: string; updated_at: string; city: string | null; province_id: number | null; type_code: string | null; claimed: boolean }

/** Cada URL con sus versiones en castellano, inglés y portugués (hreflang). */
const entrada = (ruta: string, extra: Partial<MetadataRoute.Sitemap[number]> = {}): MetadataRoute.Sitemap[number] => ({
  url: SITIO + enIdioma(ruta, 'es'),
  alternates: { languages: { 'es-AR': SITIO + enIdioma(ruta, 'es'), en: SITIO + enIdioma(ruta, 'en'), 'pt-BR': SITIO + enIdioma(ruta, 'pt') } },
  ...extra,
})

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const hoy = new Date().toISOString()
  const fijas = [
    entrada('/', { changeFrequency: 'daily', priority: 1, lastModified: hoy }),
    entrada('/alojamientos', { changeFrequency: 'daily', priority: 0.9, lastModified: hoy }),
    entrada('/publicar-alojamiento', { changeFrequency: 'monthly', priority: 0.6 }),
  ]
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !clave) return fijas
  try {
    const sb = createClient(url, clave, { auth: { persistSession: false } })
    const { data } = await sb.from('establishments').select('slug, updated_at, city, province_id, type_code, claimed')
      .eq('status', 'publicado').is('deleted_at', null).limit(5000)
    const lista = (data ?? []) as Est[]
    // Páginas de búsqueda por provincia, ciudad y tipo, solo si tienen algo para mostrar (y con la misma forma que su canónica)
    const busquedas = new Map<string, string>()
    const nueva = (q: Record<string, string | number | null | undefined>, fecha: string) => {
      const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)]))
      const ruta = `/alojamientos?${p}`
      if ((busquedas.get(ruta) ?? '') < fecha) busquedas.set(ruta, fecha)
    }
    for (const e of lista) {
      if (!e.province_id) continue
      nueva({ provincia: e.province_id }, e.updated_at)
      if (e.city) nueva({ provincia: e.province_id, ciudad: e.city }, e.updated_at)
      if (e.type_code) nueva({ provincia: e.province_id, tipo: e.type_code }, e.updated_at)
      if (e.city && e.type_code) nueva({ provincia: e.province_id, ciudad: e.city, tipo: e.type_code }, e.updated_at)
    }
    return [
      ...fijas,
      ...[...busquedas].map(([ruta, fecha]) => entrada(ruta, { changeFrequency: 'weekly', priority: 0.7, lastModified: fecha })),
      // Las fichas informativas (sin reclamar) no se indexan, así que no van al mapa del sitio
      ...lista.filter((e) => e.claimed).map((e) => entrada(`/alojamiento/${e.slug}`, { changeFrequency: 'weekly', priority: 0.8, lastModified: e.updated_at })),
    ]
  } catch {
    return fijas
  }
}
