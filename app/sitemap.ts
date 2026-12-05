import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'

// Se arma en cada pedido (con caché de 1 hora), no durante la compilación.
export const dynamic = 'force-dynamic'
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  const fijas = ['', '/alojamientos', '/publicar-alojamiento', '/registro-establecimiento'].map((r) => ({ url: `${sitio}${r}`, changeFrequency: 'weekly' as const }))
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !clave) return fijas
  try {
    const sb = createClient(url, clave, { auth: { persistSession: false } })
    const { data } = await sb.from('establishments').select('slug, updated_at').eq('status', 'publicado').eq('claimed', true).is('deleted_at', null).limit(5000)
    return [...fijas, ...(data ?? []).map((e) => ({ url: `${sitio}/alojamiento/${e.slug}`, lastModified: e.updated_at }))]
  } catch {
    return fijas
  }
}
