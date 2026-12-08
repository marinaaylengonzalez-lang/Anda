// Solo servidor. Cobro automático de los planes con Suscripciones de Mercado Pago: la plata entra a la cuenta de RentalMundo.
// Variable (nunca con NEXT_PUBLIC_): MP_ACCESS_TOKEN, el Access Token de producción de la app de Suscripciones.
import { randomBytes } from 'node:crypto'
import { SITIO } from './seo'

const API = 'https://api.mercadopago.com'
export const planesMpListo = () => !!process.env.MP_ACCESS_TOKEN && (process.env.CRON_SECRET?.length ?? 0) >= 24

async function mp<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API}${ruta}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, 'Content-Type': 'application/json', ...(init.method && init.method !== 'GET' ? { 'X-Idempotency-Key': randomBytes(16).toString('hex') } : {}) },
    signal: AbortSignal.timeout(10000), cache: 'no-store',
  })
  if (!r.ok) throw Object.assign(new Error(`Mercado Pago respondió ${r.status}`), { status: r.status })
  return (await r.json()) as T
}

export type Suscripcion = { id: string; status: string; external_reference: string | null; init_point?: string }

/** Crea la suscripción pendiente; Mercado Pago muestra su pantalla para cargar la tarjeta y después cobra solo. */
export async function crearSuscripcion(p: { org: string; plan: string; nombre: string; periodo: 'mensual' | 'anual'; monto: number; email: string }) {
  const s = await mp<Suscripcion>('/preapproval', {
    method: 'POST',
    body: JSON.stringify({
      reason: `RentalMundo · Plan ${p.nombre} ${p.periodo === 'anual' ? 'anual' : 'mensual'}`,
      external_reference: p.org,
      payer_email: p.email,
      back_url: `${SITIO}/business/plan?mp=volvio`,
      status: 'pending',
      auto_recurring: { frequency: p.periodo === 'anual' ? 12 : 1, frequency_type: 'months', transaction_amount: p.monto, currency_id: 'ARS' },
    }),
  })
  if (!s.id || !s.init_point || !/^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.ar)?\//.test(s.init_point)) throw new Error('Respuesta de Mercado Pago incompleta')
  return s
}

export const consultarSuscripcion = (id: string) => mp<Suscripcion>(`/preapproval/${encodeURIComponent(id)}`)
export const cancelarSuscripcion = (id: string) => mp<Suscripcion>(`/preapproval/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ status: 'cancelled' }) })

export type CobroAutorizado = { id: number | string; preapproval_id: string; transaction_amount: number; currency_id: string; payment?: { id: number; status: string } }
export const consultarCobro = (id: string) => mp<CobroAutorizado>(`/authorized_payments/${encodeURIComponent(id)}`)
