import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { enIdioma, SITIO } from '@/lib/seo'
import { rutaDestino, slugCiudad, textoDestino, TEXTOS_DESTINO } from '@/lib/destinos'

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
    const [{ data }, { data: provs }] = await Promise.all([
      sb.from('establishments').select('slug, updated_at, city, province_id, type_code, claimed').eq('status', 'publicado').is('deleted_at', null).limit(5000),
      sb.from('provinces').select('id, slug'),
    ])
    const lista = (data ?? []) as Est[]
    const slugProv = new Map((provs ?? []).map((p) => [p.id as number, p.slug as string]))
    // Páginas de destino con dirección legible. Van al mapa solo si tienen texto propio o algún alojamiento reclamado
    // (las que solo muestran perfiles informativos se consideran contenido pobre y no se indexan).
    const busquedas = new Map<string, string>()
    const nueva = (ruta: string, fecha: string) => { if ((busquedas.get(ruta) ?? '') < fecha) busquedas.set(ruta, fecha) }
    for (const e of lista) {
      const prov = e.province_id ? slugProv.get(e.province_id) : undefined
      if (!prov) continue
      const ciudad = e.city ? slugCiudad(e.city) : undefined
      if (e.claimed || textoDestino(prov)) nueva(rutaDestino(prov), e.updated_at)
      if (ciudad && (e.claimed || textoDestino(prov, ciudad))) nueva(rutaDestino(prov, e.city), e.updated_at)
      if (e.claimed && e.type_code) {
        nueva(`${rutaDestino(prov)}?tipo=${e.type_code}`, e.updated_at)
        if (ciudad) nueva(`${rutaDestino(prov, e.city)}?tipo=${e.type_code}`, e.updated_at)
      }
    }
    // Destinos con texto propio aunque todavía no tengan alojamientos
    for (const clave of Object.keys(TEXTOS_DESTINO)) {
      const [prov, ciudad] = clave.split('/')
      nueva(`/alojamientos/${prov}${ciudad ? `/${ciudad}` : ''}`, hoy)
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
