import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/supabase'
import { VERSION_BASE } from '@/lib/version'

export const dynamic = 'force-dynamic'

/** Chequeo de salud para un monitor externo (por ejemplo UptimeRobot): la web responde, la base contesta y tiene todas las migraciones. */
export async function GET() {
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } })
  const { data, error } = await sb.rpc('version_base')
  const base = typeof data === 'number' ? data : null
  const ok = !error && base !== null && base >= VERSION_BASE
  return Response.json(
    { ok, base, esperada: VERSION_BASE, problema: ok ? undefined : error ? 'La base no responde o falta la migración 018.' : `Falta correr la migración ${String(VERSION_BASE).padStart(3, '0')}.` },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  )
}
