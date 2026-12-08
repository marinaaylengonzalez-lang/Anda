'use client'
import { useActionState } from 'react'
import ResumenReserva from '@/components/ResumenReserva'
import PagarSena from '@/components/PagarSena'
import type { Idioma, Txt } from '@/lib/idioma-textos'
import { consultarReserva } from './acciones'

export default function Consulta({ codigo, l, pago }: { codigo?: string; l: Idioma; pago?: string }) {
  const t = (x: Txt) => x[l]
  const [res, consultar, pending] = useActionState(consultarReserva, null)
  const r = res?.reserva
  return (
    <>
      {pago === 'ok' && <p className="aviso ok" role="status">{t({ es: 'Mercado Pago aprobó tu pago. En unos minutos tu reserva figura con la seña pagada.', en: 'Mercado Pago approved your payment. In a few minutes your booking will show the deposit as paid.', pt: 'O Mercado Pago aprovou seu pagamento. Em alguns minutos a reserva aparece com o sinal pago.' })}</p>}
      {pago === 'pendiente' && <p className="aviso" role="status">{t({ es: 'Tu pago quedó pendiente en Mercado Pago. Cuando se acredite, la reserva se actualiza sola.', en: 'Your payment is pending in Mercado Pago. Once it clears, your booking updates automatically.', pt: 'Seu pagamento ficou pendente no Mercado Pago. Quando for creditado, a reserva se atualiza sozinha.' })}</p>}
      {pago === 'error' && <p className="aviso error" role="alert">{t({ es: 'El pago no se completó. Podés intentarlo de nuevo.', en: 'The payment wasn’t completed. You can try again.', pt: 'O pagamento não foi concluído. Você pode tentar de novo.' })}</p>}
      <form className="form" action={consultar}>
        <div className="fila">
          <label>{t({ es: 'Código', en: 'Code', pt: 'Código' })}<input name="codigo" required pattern="[A-Fa-f0-9]{8}" maxLength={8} defaultValue={codigo ?? ''} style={{ textTransform: 'uppercase' }} /></label>
          <label>Email<input name="email" type="email" required maxLength={160} autoComplete="email" /></label>
        </div>
        {res?.error && <p className="aviso error" role="alert">{res.error}</p>}
        <div><button className="btn oscuro" type="submit" disabled={pending}>{pending ? t({ es: 'Buscando…', en: 'Searching…', pt: 'Buscando…' }) : t({ es: 'Ver mi reserva', en: 'See my booking', pt: 'Ver minha reserva' })}</button></div>
      </form>
      {r && (
        <div className="tarjeta" style={{ display: 'grid', gap: 12 }}>
          <ResumenReserva r={r} l={l} pago={r.sena != null && res?.email ? <PagarSena codigo={r.code} email={res.email} monto={r.sena} l={l} /> : undefined} />
          <p className="chica" style={{ margin: 0 }}>{t({ es: 'Si creás tu cuenta RentalMundo con este mismo email, esta reserva aparece sola en tu cuenta.', en: 'If you create a RentalMundo account with this same email, this booking will appear in it automatically.', pt: 'Se criar sua conta RentalMundo com este mesmo e-mail, esta reserva aparece sozinha nela.' })}</p>
        </div>
      )}
    </>
  )
}
