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
