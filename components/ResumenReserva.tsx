import Link from 'next/link'
import { enlaceWhatsApp } from '@/lib/formato'
import type { Idioma } from '@/lib/idioma-textos'
import { comoLlegar, etapa, filasReserva, textosEtapa, type ResumenReserva as R } from '@/lib/resumen-reserva'

/** Resumen de la reserva para el viajero, como un comprobante: estado, código, habitación, fechas, total y cómo llegar.
 *  Sin hooks: sirve en la pantalla de la reserva (servidor) y en "Seguí tu reserva" (navegador). */
export default function ResumenReserva({ r, l, pago }: { r: R; l: Idioma; pago?: React.ReactNode }) {
  const t = (x: { es: string; en: string; pt: string }) => x[l]
  const e = etapa(r.status)
  const { titulo, texto } = textosEtapa(r, l)
  const mapa = comoLlegar(r)
  return (
    <article className="resumen-res" aria-labelledby="t-resumen">
      {r.foto && <img className="foto" src={r.foto} alt={r.alojamiento} width={560} height={240} />}
      <div className={`etapa-res ${e}`} role="status">
        <span className="icono" aria-hidden="true">{e === 'confirmada' ? '✓' : e === 'sena' ? '$' : e === 'cancelada' ? '✕' : '…'}</span>
        <div>
          <h1 id="t-resumen">{titulo}</h1>
          <p>{texto}</p>
        </div>
      </div>
      <div className="codigo-res">
        <span>{t({ es: 'Tu código de reserva', en: 'Your booking code', pt: 'Seu código de reserva' })}</span>
        <strong>{r.code}</strong>
      </div>
      <h2 className="subtitulo" style={{ fontSize: 22 }}>{r.alojamiento}</h2>
      <dl>
        {filasReserva(r, l).slice(1).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {pago}
      <div className="acciones-res">
        {r.whatsapp && <a className="btn" style={{ background: '#25D366', color: '#0B3B1F' }} href={enlaceWhatsApp(r.whatsapp, t({ es: `Hola, les escribo por mi reserva ${r.code} en RentalMundo.`, en: `Hi! I’m writing about my RentalMundo booking ${r.code}.`, pt: `Olá! Escrevo sobre minha reserva ${r.code} no RentalMundo.` }))} target="_blank" rel="noopener noreferrer">{t({ es: 'Escribir al alojamiento', en: 'Message the host', pt: 'Falar com a hospedagem' })}</a>}
        {mapa && <a className="btn linea" href={mapa} target="_blank" rel="noopener noreferrer">{t({ es: 'Cómo llegar', en: 'Directions', pt: 'Como chegar' })}</a>}
        <Link className="btn linea" href={`/alojamiento/${r.slug}`}>{t({ es: 'Ver alojamiento', en: 'See the property', pt: 'Ver hospedagem' })}</Link>
      </div>
      <p className="chica" style={{ margin: 0 }}>{t({ es: 'Te mandamos este resumen por email. Para verlo de nuevo, entrá a “Seguí tu reserva” con el código y tu email.', en: 'We emailed you this summary. To see it again, open “Track your booking” with the code and your email.', pt: 'Enviamos este resumo por e-mail. Para ver de novo, abra “Acompanhe sua reserva” com o código e seu e-mail.' })}</p>
      <p className="chica" style={{ margin: 0 }}><Link href={`/denunciar?a=${r.slug}&c=${r.code}`}>{t({ es: '¿Tuviste un problema grave con este alojamiento? Hacé una denuncia', en: 'Had a serious problem with this property? File a report', pt: 'Teve um problema grave com esta hospedagem? Faça uma denúncia' })}</Link></p>
    </article>
  )
}
