'use server'
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase'
import { campo } from '@/lib/formato'
import { mensajeError, type Estado } from '@/lib/errores'

const UUID = /^[0-9a-f-]{36}$/
// Cada función de la base vuelve a verificar que quien llama sea administrador.
async function rpc(fn: string, args: Record<string, unknown>, ok: string): Promise<Estado> {
  const sb = await supabaseServidor()
  const { error } = await sb.rpc(fn, args)
  if (error) return { error: mensajeError(error) }
  revalidatePath('/admin', 'layout')
  return { ok }
}

export async function aprobarReclamo(_: Estado, fd: FormData): Promise<Estado> {
  const id = campo(fd, 'id', 40)
  if (!UUID.test(id)) return { error: 'Reclamo inválido.' }
  return rpc('aprobar_reclamo', { p_claim: id }, 'Aprobado: la ficha pasó a la cuenta de quien la reclamó, con el plan gratis.')
}

export async function rechazarReclamo(_: Estado, fd: FormData): Promise<Estado> {
  const id = campo(fd, 'id', 40)
  if (!UUID.test(id)) return { error: 'Reclamo inválido.' }
  return rpc('rechazar_reclamo', { p_claim: id }, 'Reclamo rechazado.')
}

export async function cambiarPlan(_: Estado, fd: FormData): Promise<Estado> {
  const org = campo(fd, 'org', 40), plan = campo(fd, 'plan', 40), estado = campo(fd, 'estado', 20), dias = Number(fd.get('dias') || 30)
  if (!UUID.test(org)) return { error: 'Alojamiento inválido.' }
  if (!['activa', 'prueba'].includes(estado)) return { error: 'Elegí si es pago o prueba.' }
  if (!Number.isInteger(dias) || dias < 1 || dias > 400) return { error: 'Los días van de 1 a 400.' }
  return rpc('admin_set_plan', { p_org: org, p_plan: plan, p_estado: estado, p_dias: dias },
    plan === 'aparece' ? 'Volvió al plan gratis.' : estado === 'prueba' ? `Prueba activada por ${dias} días.` : `Plan activado por ${dias} días.`)
}

export async function registrarCobro(_: Estado, fd: FormData): Promise<Estado> {
  const org = campo(fd, 'org', 40), plan = campo(fd, 'plan', 40)
  const monto = Number(String(fd.get('monto') ?? '').replace(/\./g, '').replace(',', '.')), meses = Number(fd.get('meses') || 1)
  if (!UUID.test(org)) return { error: 'Alojamiento inválido.' }
  if (!isFinite(monto) || monto < 0) return { error: 'Revisá el monto.' }
  if (!Number.isInteger(meses) || meses < 1 || meses > 12) return { error: 'Los meses van de 1 a 12.' }
  return rpc('admin_registrar_cobro', { p_org: org, p_plan: plan, p_ars: monto, p_meses: meses }, `Cobro registrado: plan activo por ${meses} ${meses === 1 ? 'mes' : 'meses'} más.`)
}

export async function cambiarEstadoAlojamiento(_: Estado, fd: FormData): Promise<Estado> {
  const id = campo(fd, 'id', 40), estado = campo(fd, 'estado', 20)
  if (!UUID.test(id)) return { error: 'Alojamiento inválido.' }
  return rpc('admin_estado_alojamiento', { p_est: id, p_estado: estado },
    estado === 'suspendido' ? 'Suspendido: ya no aparece en el buscador.' : estado === 'publicado' ? 'Publicado.' : 'Pasó a borrador.')
}

export async function resolverDenuncia(_: Estado, fd: FormData): Promise<Estado> {
  const id = campo(fd, 'id', 40), estado = campo(fd, 'estado', 20)
  if (!UUID.test(id) || !['resuelta', 'confirmada', 'descartada'].includes(estado)) return { error: 'Elegí cómo se cierra la denuncia.' }
  const sb = await supabaseServidor()
  const { data: suspendido, error } = await sb.rpc('admin_resolver_denuncia', { p_id: id, p_estado: estado, p_nota: campo(fd, 'nota', 1000) })
  if (error) return { error: mensajeError(error) }
  revalidatePath('/admin', 'layout')
  return { ok: suspendido ? 'Denuncia cerrada. Por las reglas internas, el alojamiento quedó suspendido.' : 'Denuncia cerrada.' }
}
