import { timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { sincronizarCanal } from '@/lib/canales'

// Sincronización automática de todos los canales. La llama la tarea programada de Vercel (vercel.json)
// con "Authorization: Bearer CRON_SECRET". La misma clave tiene que estar cargada en la base (app_settings.cron_clave).
export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Compara la clave en tiempo constante, para que no se pueda adivinar letra por letra midiendo tiempos
const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export async function GET(req: Request) {
  const clave = process.env.CRON_SECRET
  if (!clave || clave.length < 24 || !igual(req.headers.get('authorization') ?? '', `Bearer ${clave}`)) return new Response('No autorizado', { status: 401 })
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })
  const { data: canales, error } = await sb.rpc('canales_a_sincronizar', { p_clave: clave })
  if (error) return Response.json({ error: 'La clave no coincide con la de la base (app_settings).' }, { status: 500 })
  const resultados = []
  for (const c of (canales ?? []) as { id: string; name: string; ical_url: string }[]) resultados.push({ canal: c.id, ...(await sincronizarCanal(sb, c, clave)) })
  // De paso, aplica las reglas de denuncias sin resolver (suspende si corresponde)
  const { data: suspendidos } = await sb.rpc('revisar_denuncias', { p_clave: clave })
  return Response.json({ canales: resultados.length, errores: resultados.filter((r) => 'error' in r).length, suspendidos: suspendidos ?? 0 })
}
