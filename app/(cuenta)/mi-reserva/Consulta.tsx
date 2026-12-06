'use client'
import { useActionState } from 'react'
import Link from 'next/link'
import { ars, desglose, enlaceWhatsApp, noches } from '@/lib/formato'
import { ESTADOS_I18N, type Idioma, type Txt } from '@/lib/idioma-textos'
import { consultarReserva } from './acciones'

export default function Consulta({ codigo, l }: { codigo?: string; l: Idioma }) {
  const t = (x: Txt) => x[l]
  const [res, consultar, pending] = useActionState(consultarReserva, null)
  const r = res?.reserva
  return (
    <>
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
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {r.whatsapp && <a className="btn" style={{ background: '#25D366', color: '#0B3B1F' }} href={enlaceWhatsApp(r.whatsapp, t({ es: `Hola, les escribo por mi reserva ${r.code} en RentalMundo.`, en: `Hi! I’m writing about my RentalMundo booking ${r.code}.`, pt: `Olá! Escrevo sobre minha reserva ${r.code} no RentalMundo.` }))} target="_blank" rel="noopener noreferrer">{t({ es: 'Escribir al alojamiento', en: 'Message the host', pt: 'Falar com a hospedagem' })}</a>}
            <Link className="btn linea" href={`/alojamiento/${r.slug}`}>{t({ es: 'Ver alojamiento', en: 'See the property', pt: 'Ver hospedagem' })}</Link>
          </div>
          <p className="chica" style={{ margin: 0 }}>{t({ es: 'Si creás tu cuenta RentalMundo con este mismo email, esta reserva aparece sola en tu cuenta.', en: 'If you create an RentalMundo account with this same email, this booking will appear in it automatically.', pt: 'Se criar sua conta RentalMundo com este mesmo e-mail, esta reserva aparece sozinha nela.' })}</p>
        </section>
      )}
    </>
  )
}
