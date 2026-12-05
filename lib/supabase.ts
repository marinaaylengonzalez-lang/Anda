import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

/** Cliente de Supabase para componentes de servidor, acciones y rutas. Usa la sesión del usuario (cookies). */
export async function supabaseServidor() {
  const almacen = await cookies()
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => almacen.set(name, value, options))
        } catch {
          // En componentes de servidor no se pueden escribir cookies; el proxy refresca la sesión.
        }
      },
    },
  })
}

export async function usuarioActual() {
  const sb = await supabaseServidor()
  const { data } = await sb.auth.getUser()
  return { sb, user: data.user }
}
