'use client'
import { useActionState } from 'react'
import { ars } from '@/lib/formato'
import type { Idioma } from '@/lib/idioma-textos'
import { pagarSena } from '@/app/(cuenta)/mi-reserva/acciones'

/** Botón para pagar la seña con Mercado Pago (el pago va directo al alojamiento). */
export default function PagarSena({ codigo, email, monto, l }: { codigo: string; email: string; monto: number; l: Idioma }) {
  const t = (x: { es: string; en: string; pt: string }) => x[l]
  const [res, pagar, pagando] = useActionState(pagarSena, null)
  return (
    <form action={pagar} className="pago-sena">
      <input type="hidden" name="codigo" value={codigo} /><input type="hidden" name="email" value={email} />
      <button className="btn" type="submit" disabled={pagando}>{pagando ? t({ es: 'Abriendo Mercado Pago…', en: 'Opening Mercado Pago…', pt: 'Abrindo o Mercado Pago…' }) : `${t({ es: 'Pagar la seña de', en: 'Pay the deposit of', pt: 'Pagar o sinal de' })} ${ars(monto)} ${t({ es: 'con Mercado Pago', en: 'with Mercado Pago', pt: 'com Mercado Pago' })}`}</button>
      {res?.error && <p className="aviso error" role="alert">{res.error}</p>}
    </form>
  )
}
