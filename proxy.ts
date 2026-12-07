import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PRIVADAS = ['/business', '/mi-cuenta', '/actualizar-clave', '/admin']

/** Refresca la sesión de Supabase en cada pedido y protege las rutas privadas. */
export async function proxy(request: NextRequest) {
  let respuesta = NextResponse.next({ request })
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value))
        respuesta = NextResponse.next({ request })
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
  return respuesta
}

export const config = {
  matcher: ['/((?!api/|_next/static|_next/image|icon.png|apple-icon.png|logo|simbolo.png|icono-|manifest.webmanifest|panel.webmanifest|robots.txt|sitemap.xml).*)'],
}
