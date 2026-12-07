'use server'
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase'
import { campo } from '@/lib/formato'
import { mensajeError, type Estado } from '@/lib/errores'

export async function cancelarReserva(_: Estado, fd: FormData): Promise<Estado> {
  const codigo = campo(fd, 'codigo', 12)
  if (!/^[A-F0-9]{8}$/.test(codigo)) return { error: 'Código inválido.' }
  const sb = await supabaseServidor()
  const { error } = await sb.rpc('cancelar_mi_reserva', { p_code: codigo })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/mi-cuenta')
  return { ok: 'Cancelaste la solicitud.' }
}

export async function guardarPerfil(_: Estado, fd: FormData): Promise<Estado> {
  const nombre = campo(fd, 'nombre', 120)
  const telefono = campo(fd, 'telefono', 25)
  if (nombre.length < 2) return { error: 'Escribí tu nombre.' }
  if (telefono && !/^[0-9+ ()-]{6,25}$/.test(telefono)) return { error: 'Revisá el teléfono.' }
  const sb = await supabaseServidor()
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) return { error: 'Tu sesión venció. Volvé a ingresar.' }
  const { error } = await sb.from('profiles').update({ full_name: nombre, phone: telefono || null, marketing_consent: fd.get('novedades') === 'si' }).eq('id', auth.user.id)
  if (error) return { error: mensajeError(error) }
  return { ok: 'Datos guardados.' }
}

export async function dejarOpinion(_: Estado, fd: FormData): Promise<Estado> {
  const codigo = campo(fd, 'codigo', 12)
  const puntaje = Number(fd.get('puntaje'))
  if (!/^[A-F0-9]{8}$/.test(codigo)) return { error: 'Código inválido.' }
  if (!Number.isInteger(puntaje) || puntaje < 1 || puntaje > 5) return { error: 'Elegí de 1 a 5 estrellas.' }
  const sb = await supabaseServidor()
  const { error } = await sb.rpc('dejar_opinion', { p_code: codigo, p_rating: puntaje, p_comment: campo(fd, 'comentario', 1500) })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/mi-cuenta')
  return { ok: '¡Gracias! Tu opinión ya está publicada.' }
}

export async function cerrarDenuncia(_: Estado, fd: FormData): Promise<Estado> {
  const id = campo(fd, 'id', 40)
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: 'Denuncia inválida.' }
  const sb = await supabaseServidor()
  const { error } = await sb.rpc('cerrar_mi_denuncia', { p_id: id })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/mi-cuenta')
  return { ok: 'Gracias: marcamos la denuncia como resuelta.' }
}
