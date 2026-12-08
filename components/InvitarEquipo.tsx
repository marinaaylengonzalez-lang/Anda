'use client'
import { useActionState, useState } from 'react'
import type { EstadoInvitacion } from '@/app/business/acciones'

/** Invitar a alguien al equipo: si el email no sale, muestra el enlace para mandarlo por WhatsApp. */
export default function InvitarEquipo({ invitar, roles }: { invitar: (e: EstadoInvitacion, fd: FormData) => Promise<EstadoInvitacion>; roles: { valor: string; nombre: string; detalle: string }[] }) {
  const [estado, accion, enviando] = useActionState(invitar, null)
  const [copiado, setCopiado] = useState(false)
  return (
    <form action={accion} className="form" style={{ display: 'grid', gap: 12 }}>
      <div className="fila">
        <label>Email de la persona<input name="email" type="email" required maxLength={160} autoComplete="off" /></label>
        <label>Qué va a hacer<select name="rol" required defaultValue="recepcion">{roles.map((r) => <option key={r.valor} value={r.valor}>{r.nombre}: {r.detalle}</option>)}</select></label>
      </div>
      <button className="btn" type="submit" disabled={enviando} style={{ justifySelf: 'start' }}>{enviando ? 'Invitando…' : 'Invitar'}</button>
      <div aria-live="polite">
        {estado?.error && <p className="aviso error" role="alert">{estado.error}</p>}
        {estado?.ok && <p className="aviso ok">{estado.ok}</p>}
        {estado?.enlace && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <input readOnly value={estado.enlace} aria-label="Enlace de invitación" style={{ flex: '1 1 260px' }} onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn linea chico" onClick={() => navigator.clipboard.writeText(estado.enlace!).then(() => setCopiado(true))}>{copiado ? 'Copiado' : 'Copiar'}</button>
            <a className="btn linea chico" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Te invito al panel de RentalMundo. Entrá con ${estado.email} y aceptá acá: ${estado.enlace}`)}`}>Mandar por WhatsApp</a>
          </div>
        )}
      </div>
    </form>
  )
}
