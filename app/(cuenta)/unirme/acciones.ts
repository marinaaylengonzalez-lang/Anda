'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase'
import { COOKIE_EST } from '@/lib/negocio'
import { mensajeError, type Estado } from '@/lib/errores'

export async function aceptarInvitacion(_: Estado, fd: FormData): Promise<Estado> {
  const token = String(fd.get('t') ?? '')
  if (!/^[0-9a-f]{64}$/.test(token)) return { error: 'El enlace no es válido.' }
  const sb = await supabaseServidor()
  const { data: org, error } = await sb.rpc('aceptar_invitacion', { p_token: token })
  if (error) return { error: mensajeError(error) }
  // Abrimos el panel directo en el alojamiento al que se sumó
  const { data: est } = await sb.from('establishments').select('id').eq('org_id', org as string).is('deleted_at', null).order('created_at').limit(1).maybeSingle()
  if (est) (await cookies()).set(COOKIE_EST, est.id, { path: '/', httpOnly: true, sameSite: 'lax', secure: true, maxAge: 60 * 60 * 24 * 365 })
  redirect('/business')
}
