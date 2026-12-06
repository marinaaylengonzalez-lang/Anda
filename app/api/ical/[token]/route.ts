import { createClient } from '@supabase/supabase-js'
import { armarIcal } from '@/lib/ical'

// Calendario de ocupación de una unidad: lo leen Booking, Airbnb, Expedia, etc. cada pocas horas.
export const dynamic = 'force-dynamic'

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/, '')
  if (!/^[0-9a-f-]{36}$/.test(token)) return new Response('No encontrado', { status: 404 })
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })
  const { data, error } = await sb.rpc('ical_unidad', { p_token: token })
  if (error) return new Response('Error', { status: 500 })
  return new Response(armarIcal('RentalMundo', data ?? []), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  })
}
