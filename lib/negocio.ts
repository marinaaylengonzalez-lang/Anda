import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { supabaseServidor } from './supabase'
import type { Plan } from './datos'

export type Establecimiento = {
  id: string
  org_id: string
  slug: string
  name: string
  status: 'borrador' | 'publicado' | 'suspendido'
}

export const COOKIE_EST = 'anda_est'

/**
 * Contexto del panel: usuario, alojamientos a los que pertenece, el alojamiento activo y su plan vigente.
 * La base de datos vuelve a verificar todo (RLS); esto solo arma la pantalla.
 */
export async function contextoNegocio() {
  const sb = await supabaseServidor()
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) redirect('/login?volver=/business')

  const { data: membresias } = await sb.from('organization_members').select('org_id').eq('user_id', auth.user.id)
  const orgs = (membresias ?? []).map((m) => m.org_id as string)
  const { data: lista } = orgs.length
    ? await sb.from('establishments').select('id, org_id, slug, name, status').in('org_id', orgs).is('deleted_at', null).order('created_at')
    : { data: [] }
  const establecimientos = (lista ?? []) as Establecimiento[]

  const elegido = (await cookies()).get(COOKIE_EST)?.value
  const est = establecimientos.find((e) => e.id === elegido) ?? establecimientos[0] ?? null

  let plan: Plan | null = null
  if (est) {
    const { data } = await sb.rpc('effective_plan', { p_org: est.org_id })
    plan = (data as Plan) ?? null
  }
  const funciones = new Set(plan?.features ?? [])
  const tiene = (f: string) => funciones.has(f)

  return { sb, user: auth.user, establecimientos, est, plan, tiene }
}
