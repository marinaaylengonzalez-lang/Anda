import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseServidor } from '@/lib/supabase'
import { canjearCodigo, cifrar, claveServidor, mpListo, titularDe, vence } from '@/lib/mercadopago'
import { SITIO } from '@/lib/seo'

// Paso 2: Mercado Pago vuelve con un código de un solo uso; lo cambiamos por el token y lo guardamos cifrado.
export const dynamic = 'force-dynamic'
const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export async function GET(req: NextRequest) {
  const volver = (q: string) => {
    const r = NextResponse.redirect(`${SITIO}/business/cobros?${q}`)
    r.cookies.set('mp_estado', '', { path: '/api/mp', maxAge: 0 })
    return r
  }
  const code = req.nextUrl.searchParams.get('code') ?? ''
  const estado = req.nextUrl.searchParams.get('state') ?? ''
  const [nonce, org] = (req.cookies.get('mp_estado')?.value ?? '').split('.')
  if (!mpListo()) return volver('error=config')
  if (!code || !nonce || !estado || !igual(nonce, estado) || !/^[0-9a-f-]{36}$/.test(org ?? '') || !/^[A-Za-z0-9_-]{4,200}$/.test(code)) return volver('error=autorizacion')
  try {
    const t = await canjearCodigo(code)
    const titular = await titularDe(t.access_token)
    const sb = await supabaseServidor()
    // La base vuelve a verificar que quien conecta sea del equipo y que el plan lo incluya
    const { error } = await sb.rpc('mp_guardar_cuenta', {
      p_clave: claveServidor(), p_org: org, p_mp_user: t.user_id, p_titular: titular,
      p_token: cifrar(t.access_token), p_refresh: cifrar(t.refresh_token), p_vence: vence(t),
    })
    if (error) return volver('error=guardar')
    return volver('ok=1')
  } catch (e) {
    console.error('Conexión con Mercado Pago', e)
    return volver('error=mercadopago')
  }
}
