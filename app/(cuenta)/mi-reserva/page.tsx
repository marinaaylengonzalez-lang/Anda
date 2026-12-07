import type { Metadata } from 'next'
import Consulta from './Consulta'
import { textos } from '@/lib/idioma'

export const metadata: Metadata = { title: 'Seguí tu reserva', robots: { index: false } }

export default async function MiReserva({ searchParams }: { searchParams: Promise<{ c?: string; pago?: string }> }) {
  const { c, pago } = await searchParams
  const { l, t } = await textos()
  return (
    <>
      <h1 className="titulo" style={{ fontSize: 36 }}>{t({ es: 'Seguí tu reserva', en: 'Track your booking', pt: 'Acompanhe sua reserva' })}</h1>
      <p style={{ margin: 0 }}>{t({ es: 'Escribí el código que te dimos al reservar y el email que usaste.', en: 'Enter the code we gave you when booking and the email you used.', pt: 'Escreva o código que demos ao reservar e o e-mail que você usou.' })}</p>
      <Consulta l={l} pago={pago && ['ok', 'pendiente', 'error'].includes(pago) ? pago : undefined} codigo={c && /^[A-Fa-f0-9]{8}$/.test(c) ? c.toUpperCase() : undefined} />
    </>
  )
}
