'use client'
import { useActionState } from 'react'
import Link from 'next/link'
import { ars, desglose, enlaceWhatsApp, noches } from '@/lib/formato'
import { ESTADOS_I18N, type Idioma, type Txt } from '@/lib/idioma-textos'
import { consultarReserva, pagarSena } from './acciones'

export default function Consulta({ codigo, l, pago }: { codigo?: string; l: Idioma; pago?: string }) {
  const t = (x: Txt) => x[l]
  const [res, consultar, pending] = useActionState(consultarReserva, null)
  const [pagoRes, pagar, pagando] = useActionState(pagarSena, null)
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
        <section className="tarjeta" role="status" style={{ display: 'grid', gap: 8 }}>
          <h2 className="subtitulo" style={{ fontSize: 22 }}>{r.alojamiento}</h2>
          <p style={{ margin: 0 }}><b>{ESTADOS_I18N[r.status] ? t(ESTADOS_I18N[r.status]) : r.status}</b> · {t({ es: 'reserva', en: 'booking', pt: 'reserva' })} {r.code}</p>
          <p style={{ margin: 0 }}>{r.room} · {r.check_in} → {r.check_out} ({noches(r.check_in, r.check_out)} {t({ es: 'noches', en: 'nights', pt: 'noites' })}) · {r.adults + r.children} {t({ es: 'personas', en: 'guests', pt: 'pessoas' })}</p>
          {r.total != null && <p style={{ margin: 0 }}>Total: <b>{ars(r.total)}</b>{desglose(r.total, r.limpieza, r.iva, r.iva_modo) && <span className="chica"> · {desglose(r.total, r.limpieza, r.iva, r.iva_modo)!.join(' · ')}</span>}</p>}
          {r.sena != null && (
            <form action={pagar} className="pago-sena">
              <input type="hidden" name="codigo" value={r.code} /><input type="hidden" name="email" value={res?.email ?? ''} />
              <button className="btn" type="submit" disabled={pagando}>{pagando ? t({ es: 'Abriendo Mercado Pago…', en: 'Opening Mercado Pago…', pt: 'Abrindo o Mercado Pago…' }) : `${t({ es: 'Pagar la seña de', en: 'Pay the deposit of', pt: 'Pagar o sinal de' })} ${ars(r.sena)} ${t({ es: 'con Mercado Pago', en: 'with Mercado Pago', pt: 'com Mercado Pago' })}`}</button>
              {pagoRes?.error && <p className="aviso error" role="alert">{pagoRes.error}</p>}
            </form>
          )}
          {r.titular && <p className="chica" style={{ margin: 0 }}>{t({ es: `La seña se paga directo al alojamiento: la cuenta de Mercado Pago es de ${r.titular}. RentalMundo no cobra ni retiene tu dinero.`, en: `The deposit goes straight to the host: the Mercado Pago account belongs to ${r.titular}. RentalMundo never collects or holds your money.`, pt: `O sinal vai direto para a hospedagem: a conta do Mercado Pago é de ${r.titular}. O RentalMundo não cobra nem retém seu dinheiro.` })}</p>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {r.whatsapp && <a className="btn" style={{ background: '#25D366', color: '#0B3B1F' }} href={enlaceWhatsApp(r.whatsapp, t({ es: `Hola, les escribo por mi reserva ${r.code} en RentalMundo.`, en: `Hi! I’m writing about my RentalMundo booking ${r.code}.`, pt: `Olá! Escrevo sobre minha reserva ${r.code} no RentalMundo.` }))} target="_blank" rel="noopener noreferrer">{t({ es: 'Escribir al alojamiento', en: 'Message the host', pt: 'Falar com a hospedagem' })}</a>}
            <Link className="btn linea" href={`/alojamiento/${r.slug}`}>{t({ es: 'Ver alojamiento', en: 'See the property', pt: 'Ver hospedagem' })}</Link>
          </div>
          <p className="chica" style={{ margin: 0 }}><Link href={`/denunciar?a=${r.slug}&c=${r.code}`}>{t({ es: '¿Tuviste un problema grave con este alojamiento? Hacé una denuncia', en: 'Had a serious problem with this property? File a report', pt: 'Teve um problema grave com esta hospedagem? Faça uma denúncia' })}</Link></p>
          <p className="chica" style={{ margin: 0 }}>{t({ es: 'Si creás tu cuenta RentalMundo con este mismo email, esta reserva aparece sola en tu cuenta.', en: 'If you create an RentalMundo account with this same email, this booking will appear in it automatically.', pt: 'Se criar sua conta RentalMundo com este mesmo e-mail, esta reserva aparece sozinha nela.' })}</p>
        </section>
      )}
    </>
  )
}
