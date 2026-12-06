'use client'
import { useActionState } from 'react'
import Link from 'next/link'
import { ars, ESTADOS, enlaceWhatsApp, fecha, noches } from '@/lib/formato'
import { consultarReserva } from './acciones'

export default function Consulta({ codigo }: { codigo?: string }) {
  const [res, consultar, pending] = useActionState(consultarReserva, null)
  const r = res?.reserva
  return (
    <>
      <form className="form" action={consultar}>
        <div className="fila">
          <label>Código<input name="codigo" required pattern="[A-Fa-f0-9]{8}" maxLength={8} defaultValue={codigo ?? ''} style={{ textTransform: 'uppercase' }} /></label>
          <label>Email<input name="email" type="email" required maxLength={160} autoComplete="email" /></label>
        </div>
        {res?.error && <p className="aviso error" role="alert">{res.error}</p>}
        <div><button className="btn oscuro" type="submit" disabled={pending}>{pending ? 'Buscando…' : 'Ver mi reserva'}</button></div>
      </form>
      {r && (
        <section className="tarjeta" role="status" style={{ display: 'grid', gap: 8 }}>
          <h2 className="subtitulo" style={{ fontSize: 22 }}>{r.alojamiento}</h2>
          <p style={{ margin: 0 }}><b>{ESTADOS[r.status] ?? r.status}</b> · reserva {r.code}</p>
          <p style={{ margin: 0 }}>{r.room} · {fecha(r.check_in)} al {fecha(r.check_out)} ({noches(r.check_in, r.check_out)} noches) · {r.adults + r.children} personas</p>
          {r.total != null && <p style={{ margin: 0 }}>Total: <b>{ars(r.total)}</b></p>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {r.whatsapp && <a className="btn" style={{ background: '#25D366', color: '#0B3B1F' }} href={enlaceWhatsApp(r.whatsapp, `Hola, les escribo por mi reserva ${r.code} en ANDÁ.`)} target="_blank" rel="noopener noreferrer">Escribir al alojamiento</a>}
            <Link className="btn linea" href={`/alojamiento/${r.slug}`}>Ver alojamiento</Link>
          </div>
          <p className="chica" style={{ margin: 0 }}>Si creás tu cuenta ANDÁ con este mismo email, esta reserva aparece sola en tu cuenta.</p>
        </section>
      )}
    </>
  )
}
