import { createClient } from '@supabase/supabase-js'
import { avisarViajero } from '@/lib/email'
import type { Idioma } from '@/lib/idioma-textos'
import type { ResumenReserva } from '@/lib/resumen-reserva'
import { claveServidor, consultarPago, mpListo, tokenVigente, type CuentaCifrada } from '@/lib/mercadopago'

// Aviso de Mercado Pago. No confiamos en lo que llega: volvemos a consultar el pago con el token del alojamiento
// y solo registramos la seña si está aprobada, es de esta reserva, en pesos y por el monto pedido.
export const dynamic = 'force-dynamic'
const UUID = /^[0-9a-f-]{36}$/

export async function POST(req: Request) {
  const url = new URL(req.url)
  const res = url.searchParams.get('r') ?? ''
  const cuerpo = (await req.json().catch(() => ({}))) as { type?: string; data?: { id?: string | number } }
  const tipo = url.searchParams.get('type') ?? url.searchParams.get('topic') ?? cuerpo.type
  const pago = String(url.searchParams.get('data.id') ?? cuerpo.data?.id ?? url.searchParams.get('id') ?? '')
  // Otros avisos (órdenes, pruebas) se aceptan sin hacer nada
  if (tipo !== 'payment' || !UUID.test(res) || !/^[0-9]{1,30}$/.test(pago) || !mpListo()) return new Response('ok')

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })
  const { data, error } = await sb.rpc('mp_reserva_aviso', { p_clave: claveServidor(), p_res: res })
  if (error) return new Response('error', { status: 500 })
  const d = data as (Omit<CuentaCifrada, 'org'> & { org: string; status: string; monto: number }) | null
  if (!d) return new Response('ok')
  try {
    const p = await consultarPago(await tokenVigente(sb, d), pago)
    if (p.status !== 'approved' || p.external_reference !== res || p.currency_id !== 'ARS' || p.transaction_amount < Number(d.monto) - 1) return new Response('ok')
    const { data: nuevo, error: e2 } = await sb.rpc('mp_registrar_sena', { p_clave: claveServidor(), p_res: res, p_pago: String(p.id), p_monto: p.transaction_amount })
    if (e2) throw e2
    // Seña pagada: la reserva queda confirmada y el viajero recibe el resumen por email
    if (nuevo !== 'repetido' && d.status === 'sena_pendiente') {
      const { data: m } = await sb.rpc('resumen_para_email', { p_clave: claveServidor(), p_res: res })
      const x = m as { resumen: ResumenReserva | null; email: string; lang: string; email_alojamiento: string | null } | null
      if (x?.resumen) await avisarViajero(x.resumen, x.email, (['en', 'pt'].includes(x.lang) ? x.lang : 'es') as Idioma, x.email_alojamiento)
    }
    return new Response('ok')
  } catch (e) {
    console.error('Aviso de Mercado Pago', e)
    return new Response('error', { status: 500 }) // Mercado Pago reintenta más tarde
  }
}
