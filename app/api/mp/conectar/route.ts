import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { contextoNegocio } from '@/lib/negocio'
import { mpListo, urlAutorizacion } from '@/lib/mercadopago'
import { SITIO } from '@/lib/seo'

// Paso 1: el alojamiento autoriza a RentalMundo en Mercado Pago. Nunca vemos su clave de Mercado Pago.
export const dynamic = 'force-dynamic'

export async function GET() {
  const { est, tiene } = await contextoNegocio()
  const volver = (q: string) => NextResponse.redirect(`${SITIO}/business/cobros?${q}`)
  if (!est || !tiene('cobro_mp')) return volver('error=plan')
  if (!mpListo() || est.moneda !== 'ARS') return volver('error=config')
  const nonce = randomBytes(24).toString('base64url')
  const r = NextResponse.redirect(urlAutorizacion(nonce))
  // El estado viaja en una cookie propia: así nadie puede completar la conexión en nombre de otro
  r.cookies.set('mp_estado', `${nonce}.${est.org_id}`, { httpOnly: true, secure: SITIO.startsWith('https://'), sameSite: 'lax', path: '/api/mp', maxAge: 600 })
  return r
}
