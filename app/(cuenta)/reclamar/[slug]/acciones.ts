'use server'
import { supabaseServidor } from '@/lib/supabase'
import { campo } from '@/lib/formato'
import { mensajeError, type Estado } from '@/lib/errores'

export async function reclamar(_: Estado, fd: FormData): Promise<Estado> {
  const id = campo(fd, 'id', 40), rol = campo(fd, 'rol', 20), tel = campo(fd, 'telefono', 25)
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: 'Alojamiento inválido.' }
  if (!['propietario', 'administrador', 'gerente', 'otro'].includes(rol)) return { error: 'Elegí tu relación con el alojamiento.' }
  if (!/^[0-9+ ()-]{6,25}$/.test(tel)) return { error: 'Revisá el teléfono: solo números, espacios y +.' }
  if (fd.get('declaro') !== 'si') return { error: 'Confirmá que representás a este alojamiento.' }
  const sb = await supabaseServidor()
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) return { error: 'Tu sesión venció. Volvé a ingresar.' }
  const { error } = await sb.from('property_claims').insert({ establishment_id: id, role: rol, phone: tel, message: campo(fd, 'mensaje', 1000) || null })
  if (error) return { error: error.code === '23505' ? 'Ya tenés un pedido pendiente para este alojamiento.' : error.code === '42501' ? 'Este alojamiento ya fue reclamado por su dueño.' : mensajeError(error) }
  return { ok: 'Recibimos tu pedido. Te contactamos para verificar que representás al alojamiento y te pasamos el control de la ficha. Mientras tanto podés seguir navegando.' }
}
