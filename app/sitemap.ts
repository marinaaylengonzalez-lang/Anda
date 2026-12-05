import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  const fijas = ['', '/alojamientos', '/publicar-alojamiento', '/registro-establecimiento'].map((r) => ({ url: `${sitio}${r}`, changeFrequency: 'weekly' as const }))
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })
  const { data } = await sb.from('establishments').select('slug, updated_at').eq('status', 'publicado').is('deleted_at', null).limit(5000)
  return [...fijas, ...(data ?? []).map((e) => ({ url: `${sitio}/alojamiento/${e.slug}`, lastModified: e.updated_at }))]
}
