import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_IDIOMA } from '@/lib/idioma-textos'

const PRIVADAS = ['/business', '/mi-cuenta', '/actualizar-clave', '/admin']
// Páginas públicas con versión por idioma: sin ?lang= siempre son en castellano (una URL = un idioma para Google)
const PUBLICA = (r: string) => r === '/' || r === '/alojamientos' || r.startsWith('/alojamientos/') || r.startsWith('/alojamiento/')
// Buscadores y vistas previas (WhatsApp, redes) nunca se redirigen: ven la URL tal cual
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|google|bing|yandex|gpt|claude|perplexity|anthropic/i
const IDIOMAS = ['es', 'en', 'pt']

/** Refresca la sesión de Supabase en cada pedido y protege las rutas privadas. */
export async function proxy(request: NextRequest) {
  // ?lang=en|pt|es en la dirección manda sobre la cookie: así cada idioma tiene su propia URL para Google (hreflang).
  const lang = request.nextUrl.searchParams.get('lang')
  const cabeceras = new Headers(request.headers)
  const ruta0 = request.nextUrl.pathname
  if (lang === 'es' || lang === 'en' || lang === 'pt') cabeceras.set('x-idioma', lang)
  else if (PUBLICA(ruta0)) {
    // Quien ya eligió inglés o portugués (cookie) o la primera vez su navegador lo pide: va a la URL de ese idioma
    const c = request.cookies.get(COOKIE_IDIOMA)?.value
    const nav = (request.headers.get('accept-language') ?? '').toLowerCase().split(',')[0]?.trim().slice(0, 2)
    const pref = c && IDIOMAS.includes(c) ? c : nav
    if (request.method === 'GET' && (pref === 'en' || pref === 'pt') && !BOT.test(request.headers.get('user-agent') ?? '')) {
      const url = request.nextUrl.clone()
      url.searchParams.set('lang', pref)
      return NextResponse.redirect(url, 307)
    }
    cabeceras.set('x-idioma', 'es')
  } else cabeceras.delete('x-idioma')
  // El panel usa la ruta para mostrar a cada rol solo lo suyo
  cabeceras.set('x-ruta', request.nextUrl.pathname)
  // Copia la cabecera de cookies cada vez: la sesión renovada por Supabase tiene que llegar a la página
  const seguir = () => { cabeceras.set('cookie', request.headers.get('cookie') ?? ''); return NextResponse.next({ request: { headers: cabeceras } }) }
  let respuesta = seguir()
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value))
        respuesta = seguir()
        lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options))
      },
    },
  })

  const { data } = await sb.auth.getUser()
  const ruta = request.nextUrl.pathname
  if (!data.user && PRIVADAS.some((p) => ruta === p || ruta.startsWith(p + '/'))) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = `?volver=${encodeURIComponent(ruta)}`
    return NextResponse.redirect(url)
  }
  // El idioma de la dirección queda guardado para el resto de la navegación
  if (lang && cabeceras.get('x-idioma') === lang && request.cookies.get(COOKIE_IDIOMA)?.value !== lang) {
    respuesta.cookies.set(COOKIE_IDIOMA, lang!, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  }
  return respuesta
}

export const config = {
  matcher: ['/((?!api/|_next/static|_next/image|icon.png|apple-icon.png|logo|simbolo.png|icono-|manifest.webmanifest|panel.webmanifest|sw.js|offline.html|robots.txt|sitemap.xml|llms.txt|og|destinos/|google).*)'],
}
