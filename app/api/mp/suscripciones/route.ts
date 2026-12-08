import { createClient } from '@supabase/supabase-js'
import { claveServidor } from '@/lib/mercadopago'
import { consultarCobro, consultarSuscripcion, planesMpListo } from '@/lib/mp-planes'

// Avisos de Mercado Pago sobre las suscripciones de los planes. No confiamos en lo que llega:
// volvemos a consultar a Mercado Pago con nuestro token y recién ahí actualizamos el plan.
export const dynamic = 'force-dynamic'
const ID = /^[A-Za-z0-9_-]{1,64}$/

export async function POST(req: Request) {
  const url = new URL(req.url)
  const cuerpo = (await req.json().catch(() => ({}))) as { type?: string; data?: { id?: string | number } }
  const tipo = url.searchParams.get('type') ?? url.searchParams.get('topic') ?? cuerpo.type ?? ''
  const id = String(url.searchParams.get('data.id') ?? cuerpo.data?.id ?? url.searchParams.get('id') ?? '')
  if (!planesMpListo() || !ID.test(id)) return new Response('ok')
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })
  try {
    if (tipo === 'subscription_preapproval' || tipo === 'preapproval') {
      const s = await consultarSuscripcion(id)
      const { error } = await sb.rpc('sus_estado', { p_clave: claveServidor(), p_id: s.id, p_estado: s.status })
      if (error) throw error
    } else if (tipo === 'subscription_authorized_payment') {
      const c = await consultarCobro(id)
      if (c.payment?.status === 'approved' && c.currency_id === 'ARS' && ID.test(String(c.preapproval_id))) {
        const { error } = await sb.rpc('sus_cobro', { p_clave: claveServidor(), p_id: c.preapproval_id, p_pago: String(c.id), p_monto: c.transaction_amount })
        if (error && !/desconocida/.test(error.message)) throw error
      }
    }
    return new Response('ok')
  } catch (e) {
    console.error('Aviso de suscripción de Mercado Pago', e)
    return new Response('error', { status: 500 }) // Mercado Pago reintenta
  }
}
