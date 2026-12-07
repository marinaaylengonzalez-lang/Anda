'use server'
import { supabaseServidor } from '@/lib/supabase'
import { campo } from '@/lib/formato'
import { mensajeError, type Estado } from '@/lib/errores'
import { MOTIVOS_DENUNCIA } from '@/lib/denuncias'

export async function crearDenuncia(_: Estado, fd: FormData): Promise<Estado> {
  const slug = campo(fd, 'a', 90), motivo = campo(fd, 'motivo', 40), detalle = campo(fd, 'detalle', 2000)
  const codigo = campo(fd, 'codigo', 8).toUpperCase(), email = campo(fd, 'email', 160)
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) return { error: 'No encontramos ese alojamiento.' }
  if (!(motivo in MOTIVOS_DENUNCIA)) return { error: 'Elegí qué pasó.' }
  if (detalle.length < 20) return { error: 'Contanos qué pasó con un poco más de detalle (al menos 20 caracteres).' }
  if (codigo && !/^[A-F0-9]{8}$/.test(codigo)) return { error: 'El código de reserva tiene 8 letras y números, como 7EDE8E78.' }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Revisá el email.' }
  const sb = await supabaseServidor()
  const { error } = await sb.rpc('crear_denuncia', { p_slug: slug, p_motivo: motivo, p_detalle: detalle, p_codigo: codigo || null, p_email: email || null })
  if (error) return { error: mensajeError(error, 'No pudimos registrar la denuncia. Probá de nuevo.') }
  return { ok: 'Recibimos tu denuncia. La revisamos con la versión del alojamiento y te escribimos al email de tu cuenta o de tu reserva.' }
}
