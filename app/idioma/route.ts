import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_IDIOMA } from '@/lib/idioma-textos'

// /idioma?l=en&volver=/alojamientos → guarda el idioma y vuelve a la misma página
export function GET(req: NextRequest) {
  const l = req.nextUrl.searchParams.get('l')
  const volver = req.nextUrl.searchParams.get('volver') ?? '/'
  const destino = volver.startsWith('/') && !volver.startsWith('//') ? volver : '/'
  const res = NextResponse.redirect(new URL(destino, req.nextUrl.origin))
  if (l === 'es' || l === 'en' || l === 'pt') res.cookies.set(COOKIE_IDIOMA, l, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  return res
}
