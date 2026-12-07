// Solo servidor. Conecta la cuenta de Mercado Pago de cada alojamiento (OAuth) y cobra la seña a su nombre:
// el dinero va directo al alojamiento, RentalMundo no lo toca.
// Variables (nunca con NEXT_PUBLIC_): MP_CLIENT_ID, MP_CLIENT_SECRET y CRON_SECRET (la clave del servidor).
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SITIO } from './seo'

const API = 'https://api.mercadopago.com'
export const VUELTA = `${SITIO}/api/mp/vuelta`
export const mpListo = () => !!(process.env.MP_CLIENT_ID && process.env.MP_CLIENT_SECRET && (process.env.CRON_SECRET?.length ?? 0) >= 24)
export const claveServidor = () => process.env.CRON_SECRET ?? ''

// Los tokens se guardan cifrados (AES-256-GCM) con una clave derivada del secreto de la app:
// aunque alguien leyera la base, no puede usarlos.
const llave = () => Buffer.from(hkdfSync('sha256', process.env.MP_CLIENT_SECRET!, 'rentalmundo-mp', 'tokens', 32))
export function cifrar(texto: string) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', llave(), iv)
  const datos = Buffer.concat([c.update(texto, 'utf8'), c.final()])
  return [iv, c.getAuthTag(), datos].map((b) => b.toString('base64url')).join('.')
}
export function descifrar(cifrado: string) {
  const [iv, tag, datos] = cifrado.split('.').map((s) => Buffer.from(s, 'base64url'))
  const d = createDecipheriv('aes-256-gcm', llave(), iv)
  d.setAuthTag(tag)
  return Buffer.concat([d.update(datos), d.final()]).toString('utf8')
}

export const urlAutorizacion = (estado: string) =>
  `https://auth.mercadopago.com/authorization?${new URLSearchParams({ client_id: process.env.MP_CLIENT_ID!, response_type: 'code', platform_id: 'mp', state: estado, redirect_uri: VUELTA })}`

type Token = { access_token: string; refresh_token: string; expires_in: number; user_id: number }

async function pedirToken(cuerpo: Record<string, string>): Promise<Token> {
  const r = await fetch(`${API}/oauth/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: process.env.MP_CLIENT_ID, client_secret: process.env.MP_CLIENT_SECRET, ...cuerpo }),
    signal: AbortSignal.timeout(10000), cache: 'no-store',
  })
  if (!r.ok) throw new Error(`Mercado Pago rechazó la autorización (${r.status})`)
  const t = (await r.json()) as Token
  if (!t.access_token || !t.refresh_token) throw new Error('Respuesta de Mercado Pago incompleta')
  return t
}
export const canjearCodigo = (code: string) => pedirToken({ grant_type: 'authorization_code', code, redirect_uri: VUELTA })
export const vence = (t: Token) => new Date(Date.now() + t.expires_in * 1000).toISOString()

/** Nombre del titular de la cuenta, tal como lo tiene Mercado Pago: es lo que ve el viajero antes de pagar. */
export async function titularDe(token: string) {
  const r = await fetch(`${API}/users/me`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000), cache: 'no-store' })
  if (!r.ok) throw new Error('No pudimos leer la cuenta de Mercado Pago')
  const u = (await r.json()) as { first_name?: string; last_name?: string; nickname?: string; company?: { brand_name?: string } }
  return ([u.first_name, u.last_name].filter(Boolean).join(' ') || u.company?.brand_name || u.nickname || 'Titular de Mercado Pago').slice(0, 120)
}

export type CuentaCifrada = { org: string; token: string; refresh: string; vence: string }

/** Devuelve un token vigente; si vence en menos de una semana lo renueva y lo guarda. */
export async function tokenVigente(sb: SupabaseClient, c: CuentaCifrada) {
  if (Date.parse(c.vence) - Date.now() > 7 * 864e5) return descifrar(c.token)
  const t = await pedirToken({ grant_type: 'refresh_token', refresh_token: descifrar(c.refresh) })
  await sb.rpc('mp_actualizar_token', { p_clave: claveServidor(), p_org: c.org, p_token: cifrar(t.access_token), p_refresh: cifrar(t.refresh_token), p_vence: vence(t) })
  return t.access_token
}

export async function crearPreferencia(token: string, p: { id: string; code: string; titulo: string; monto: number; email: string | null }) {
  const volver = (estado: string) => `${SITIO}/mi-reserva?c=${p.code}&pago=${estado}`
  const r = await fetch(`${API}/checkout/preferences`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': randomBytes(16).toString('hex') },
    body: JSON.stringify({
      items: [{ id: p.code, title: p.titulo.slice(0, 250), quantity: 1, unit_price: p.monto, currency_id: 'ARS' }],
      ...(p.email ? { payer: { email: p.email } } : {}),
      external_reference: p.id,
      back_urls: { success: volver('ok'), pending: volver('pendiente'), failure: volver('error') },
      auto_return: 'approved',
      expires: true,
      expiration_date_to: new Date(Date.now() + 48 * 36e5).toISOString(),
      ...(SITIO.startsWith('https://') ? { notification_url: `${SITIO}/api/mp/aviso?r=${p.id}` } : {}),
    }),
    signal: AbortSignal.timeout(10000), cache: 'no-store',
  })
  if (!r.ok) throw new Error(`Mercado Pago no creó el cobro (${r.status})`)
  const { init_point } = (await r.json()) as { init_point?: string }
  if (!init_point || !/^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.ar)?\//.test(init_point)) throw new Error('Enlace de pago inválido')
  return init_point
}

export async function consultarPago(token: string, id: string) {
  const r = await fetch(`${API}/v1/payments/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000), cache: 'no-store' })
  if (!r.ok) throw new Error(`No pudimos consultar el pago (${r.status})`)
  return (await r.json()) as { id: number; status: string; external_reference: string | null; transaction_amount: number; currency_id: string }
}
