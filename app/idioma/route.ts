import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_IDIOMA } from '@/lib/idioma-textos'

// /idioma?l=en&volver=/alojamientos → guarda el idioma y vuelve a la misma página, con ?lang= en la dirección
export function GET(req: NextRequest) {
  const l = req.nextUrl.searchParams.get('l')
  const volver = req.nextUrl.searchParams.get('volver') ?? '/'
  const destino = new URL(volver.startsWith('/') && !volver.startsWith('//') ? volver : '/', req.nextUrl.origin)
  if (destino.origin !== req.nextUrl.origin) destino.href = new URL('/', req.nextUrl.origin).href
  if (l === 'en' || l === 'pt') destino.searchParams.set('lang', l)
  else destino.searchParams.delete('lang')
  const res = NextResponse.redirect(destino)
  if (l === 'es' || l === 'en' || l === 'pt') res.cookies.set(COOKIE_IDIOMA, l, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  return res
}
