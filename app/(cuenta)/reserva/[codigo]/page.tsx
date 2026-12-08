import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import ResumenReserva from '@/components/ResumenReserva'
import PagarSena from '@/components/PagarSena'
import { supabaseServidor } from '@/lib/supabase'
import { textos } from '@/lib/idioma'
import { COOKIE_RESERVA, type ResumenReserva as R } from '@/lib/resumen-reserva'

export const metadata: Metadata = { title: 'Tu reserva', robots: { index: false } }

/** Pantalla que ve el viajero apenas reserva. Solo la abre quien hizo la reserva en este navegador (o con su cuenta). */
export default async function Reserva({ params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  if (!/^[A-F0-9]{8}$/.test(codigo)) notFound()
  const { l, t } = await textos()
  const sb = await supabaseServidor()
  const [guardada, { data: auth }] = await Promise.all([(await cookies()).get(COOKIE_RESERVA)?.value, sb.auth.getUser()])
  const [cod, emailCookie] = (guardada ?? '').split('|')
  const email = cod === codigo && emailCookie ? emailCookie : auth.user?.email
  const { data } = email ? await sb.rpc('consultar_reserva', { p_code: codigo, p_email: email }) : { data: null }
  if (!data || !email) return (
    <>
      <h1 className="titulo" style={{ fontSize: 32 }}>{t({ es: 'Ver tu reserva', en: 'See your booking', pt: 'Ver sua reserva' })}</h1>
      <p style={{ margin: 0 }}>{t({ es: 'Para cuidar tus datos, abrila con el código y el email con el que reservaste.', en: 'To protect your data, open it with the code and the email you booked with.', pt: 'Para proteger seus dados, abra com o código e o e-mail usado na reserva.' })}</p>
      <Link className="btn" href={`/mi-reserva?c=${codigo}`} style={{ justifySelf: 'start' }}>{t({ es: 'Seguí tu reserva', en: 'Track your booking', pt: 'Acompanhe sua reserva' })}</Link>
    </>
  )
  const r = data as R
  return <ResumenReserva r={r} l={l} pago={r.sena != null ? <PagarSena codigo={r.code} email={email} monto={r.sena} l={l} /> : undefined} />
}
