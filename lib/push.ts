// Solo servidor. Avisos al celular (Web Push) sin librerías: el aviso va vacío y el celular muestra
// "Reserva nueva" y abre el panel. Así no viaja ningún dato del huésped por el servicio de avisos.
// Las claves (VAPID) se derivan de CRON_SECRET: si se cambia ese secreto, cada celular tiene que activar los avisos de nuevo.
import { createECDH, createPrivateKey, hkdfSync, sign } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { claveServidor } from './mercadopago'

const b64u = (b: Buffer) => b.toString('base64url')

function claves() {
  const secreto = process.env.CRON_SECRET
  if (!secreto || secreto.length < 16) return null
  const d = Buffer.from(hkdfSync('sha256', secreto, 'rentalmundo-push', 'vapid', 32))
  const ecdh = createECDH('prime256v1')
  ecdh.setPrivateKey(d)
  const pub = ecdh.getPublicKey() // 65 bytes sin comprimir
  const privada = createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: b64u(d), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33)) }, format: 'jwk' })
  return { publica: b64u(pub), privada }
}

/** Clave pública para que el navegador se suscriba (no es secreta). Null si los avisos no están configurados. */
export const clavePublicaPush = () => claves()?.publica ?? null

function firma(endpoint: string, k: NonNullable<ReturnType<typeof claves>>) {
  const aud = new URL(endpoint).origin
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.rentalmundo.com'
  const cab = b64u(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const cuerpo = b64u(Buffer.from(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sitio })))
  const s = sign('sha256', Buffer.from(`${cab}.${cuerpo}`), { key: k.privada, dsaEncoding: 'ieee-p1363' })
  return `vapid t=${cab}.${cuerpo}.${b64u(s)}, k=${k.publica}`
}

/** Avisa a los celulares del equipo que entró la reserva `code`. Nunca lanza error. */
export async function avisarCelulares(sb: SupabaseClient, code: string) {
  const k = claves()
  if (!k) return
  try {
    const { data } = await sb.rpc('push_destinos', { p_clave: claveServidor(), p_code: code })
    const destinos = ((data ?? []) as string[]).filter((e) => /^https:\/\//.test(e)).slice(0, 20)
    await Promise.all(destinos.map(async (endpoint) => {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: firma(endpoint, k), TTL: '86400', Urgency: 'high', 'Content-Length': '0' },
        signal: AbortSignal.timeout(6000),
      }).catch(() => null)
      // El celular desinstaló la app o revocó el permiso: se borra
      if (r && (r.status === 404 || r.status === 410)) await sb.rpc('push_borrar', { p_clave: claveServidor(), p_endpoint: endpoint })
    }))
  } catch (e) {
    console.error('Aviso al celular no enviado', e)
  }
}
