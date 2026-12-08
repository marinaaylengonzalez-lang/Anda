'use server'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase'
import { campo } from '@/lib/formato'
import type { Estado } from '@/lib/errores'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Solo se vuelve a rutas internas, para no abrir redirecciones a otros sitios. */
const destinoSeguro = (v: string, porDefecto: string) => (v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') ? v : porDefecto)

async function origen() {
  return process.env.NEXT_PUBLIC_SITE_URL || (await headers()).get('origin') || 'http://localhost:3000'
}

const mensajeAuth = (m?: string) => {
  if (!m) return 'No pudimos completar la operación. Probá de nuevo.'
  if (/invalid login credentials/i.test(m)) return 'El email o la contraseña no coinciden.'
  if (/email not confirmed/i.test(m)) return 'Todavía no confirmaste tu email. Revisá tu casilla (y la carpeta de spam).'
  if (/already registered|already exists/i.test(m)) return 'Ya hay una cuenta con ese email. Ingresá o recuperá tu contraseña.'
  if (/rate limit|too many/i.test(m)) return 'Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo.'
  if (/password/i.test(m)) return 'La contraseña no cumple los requisitos: usá al menos 8 caracteres.'
  return 'No pudimos completar la operación. Probá de nuevo.'
}

export async function ingresar(_: Estado, fd: FormData): Promise<Estado> {
  const email = campo(fd, 'email', 160).toLowerCase()
  const password = String(fd.get('password') ?? '')
  if (!EMAIL.test(email) || !password) return { error: 'Completá tu email y tu contraseña.' }
  const sb = await supabaseServidor()
  const { data, error } = await sb.auth.signInWithPassword({ email, password })
  if (error) return { error: mensajeAuth(error.message) }
  const { data: perfil } = await sb.from('profiles').select('account_type').eq('id', data.user.id).maybeSingle()
  redirect(destinoSeguro(campo(fd, 'volver', 300), perfil?.account_type === 'alojamiento' ? '/business' : '/mi-cuenta'))
}

export async function registrarViajero(_: Estado, fd: FormData): Promise<Estado> {
  const nombre = campo(fd, 'nombre', 120)
  const email = campo(fd, 'email', 160).toLowerCase()
  const password = String(fd.get('password') ?? '')
  if (nombre.length < 2) return { error: 'Escribí tu nombre y apellido.' }
  if (!EMAIL.test(email)) return { error: 'Revisá el email.' }
  if (password.length < 8) return { error: 'La contraseña tiene que tener al menos 8 caracteres.' }
  if (fd.get('terminos') !== 'si') return { error: 'Tenés que aceptar los términos y la política de privacidad.' }
  const sb = await supabaseServidor()
  const { data, error } = await sb.auth.signUp({
    email, password,
    options: {
      emailRedirectTo: `${await origen()}/auth/callback?next=/mi-cuenta`,
      data: { account_type: 'viajero', full_name: nombre, marketing_consent: fd.get('novedades') === 'si' },
    },
  })
  if (error) return { error: mensajeAuth(error.message) }
  if (data.session) redirect('/mi-cuenta')
  return { ok: `Te mandamos un email a ${email}. Abrí el enlace para confirmar tu cuenta y listo.` }
}

export async function registrarAlojamiento(_: Estado, fd: FormData): Promise<Estado> {
  const nombre = campo(fd, 'nombre', 120)
  const alojamiento = campo(fd, 'alojamiento', 120)
  const email = campo(fd, 'email', 160).toLowerCase()
  const password = String(fd.get('password') ?? '')
  const provincia = Number(fd.get('provincia'))
  const ciudad = campo(fd, 'ciudad', 80)
  const tipo = campo(fd, 'tipo', 40)
  const whatsapp = campo(fd, 'whatsapp', 25).replace(/\D/g, '')
  if (nombre.length < 2) return { error: 'Escribí el nombre de la persona responsable.' }
  if (alojamiento.length < 2) return { error: 'Escribí el nombre del alojamiento.' }
  if (!Number.isInteger(provincia) || provincia < 1) return { error: 'Elegí la provincia o el estado.' }
  if (ciudad.length < 2) return { error: 'Escribí la ciudad o localidad.' }
  if (!tipo) return { error: 'Elegí el tipo de alojamiento.' }
  if (whatsapp && (whatsapp.length < 8 || whatsapp.length > 15)) return { error: 'Revisá el WhatsApp: con código de área, solo números. Ej.: 5493757123456.' }
  if (!EMAIL.test(email)) return { error: 'Revisá el email.' }
  if (password.length < 8) return { error: 'La contraseña tiene que tener al menos 8 caracteres.' }
  if (fd.get('terminos') !== 'si') return { error: 'Tenés que aceptar los términos y la política de privacidad.' }
  const sb = await supabaseServidor()
  const { data, error } = await sb.auth.signUp({
    email, password,
    options: {
      emailRedirectTo: `${await origen()}/auth/callback?next=/business`,
      data: {
        account_type: 'alojamiento', full_name: nombre, establishment_name: alojamiento, province_id: String(provincia),
        city: ciudad, type_code: tipo, whatsapp, phone: campo(fd, 'telefono', 25),
      },
    },
  })
  if (error) return { error: mensajeAuth(error.message) }
  if (data.session) redirect('/business')
  return { ok: `Te mandamos un email a ${email}. Confirmá tu cuenta y entrá a tu panel para completar la ficha de ${alojamiento}.` }
}

export async function recuperarClave(_: Estado, fd: FormData): Promise<Estado> {
  const email = campo(fd, 'email', 160).toLowerCase()
  if (!EMAIL.test(email)) return { error: 'Revisá el email.' }
  const sb = await supabaseServidor()
  await sb.auth.resetPasswordForEmail(email, { redirectTo: `${await origen()}/auth/callback?next=/actualizar-clave` })
  // Mismo mensaje exista o no la cuenta, para no revelar qué emails están registrados.
  return { ok: 'Si hay una cuenta con ese email, te llega un enlace para crear una contraseña nueva.' }
}

export async function actualizarClave(_: Estado, fd: FormData): Promise<Estado> {
  const password = String(fd.get('password') ?? '')
  if (password.length < 8) return { error: 'La contraseña tiene que tener al menos 8 caracteres.' }
  if (password !== String(fd.get('repetir') ?? '')) return { error: 'Las contraseñas no coinciden.' }
  const sb = await supabaseServidor()
  const { error } = await sb.auth.updateUser({ password })
  if (error) return { error: mensajeAuth(error.message) }
  return { ok: 'Listo, tu contraseña quedó actualizada.' }
}

export async function salir() {
  const sb = await supabaseServidor()
  await sb.auth.signOut()
  redirect('/')
}
