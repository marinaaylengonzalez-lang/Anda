import { NextResponse, type NextRequest } from 'next/server'
import { supabaseServidor } from '@/lib/supabase'
import { enlaceWhatsApp, esBot } from '@/lib/formato'

/**
 * Salida contada de la ficha: suma el clic en las estadísticas del alojamiento y redirige.
 * El destino sale siempre de la base (nunca de la URL), así que no sirve como redirección abierta.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string; destino: string }> }) {
  const { slug, destino } = await params
  const ficha = new URL(`/alojamiento/${encodeURIComponent(slug)}`, req.url)
  if (!/^[a-z0-9-]{3,90}$/.test(slug) || !['whatsapp', 'web'].includes(destino)) return NextResponse.redirect(ficha)

  const sb = await supabaseServidor()
  const { data } = await sb.rpc('ficha_publica', { p_slug: slug })
  const f = data as { whatsapp: string | null; website: string | null } | null
  const url = destino === 'whatsapp' && f?.whatsapp ? enlaceWhatsApp(f.whatsapp, (req.nextUrl.searchParams.get('m') ?? '').slice(0, 1000))
    : destino === 'web' && f?.website && /^https?:\/\/[^/\s]+/i.test(f.website) ? f.website : null
  if (!url) return NextResponse.redirect(ficha)

  if (!esBot(req.headers.get('user-agent'))) await sb.rpc('contar_evento', { p_slug: slug, p_tipo: destino })
  const res = NextResponse.redirect(url, 302)
  res.headers.set('X-Robots-Tag', 'noindex, nofollow')
  res.headers.set('Cache-Control', 'no-store')
  return res
}
