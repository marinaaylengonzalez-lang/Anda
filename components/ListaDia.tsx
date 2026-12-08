import Link from 'next/link'
import Rapido from '@/components/Rapido'
import { dinero, enlaceWhatsApp, ESTADOS, fecha } from '@/lib/formato'
import type { ResDia } from '@/lib/operacion'

type Props = {
  titulo: string
  filas: ResDia[]
  vacio: string
  alojamiento: string
  /** Qué se puede hacer en cada fila */
  accion?: 'llego' | 'se-fue' | 'saldo'
  enlace?: [string, string]
  /** Moneda del alojamiento (pesos o reales) */
  moneda?: string
}

const Saldo = ({ r, moneda }: { r: ResDia; moneda?: string }) => (r.saldo
  ? <span className="chica" style={{ display: 'block', color: 'var(--error)', fontWeight: 600 }}>Falta cobrar {dinero(r.saldo, moneda)}</span>
  : r.saldo === 0 ? <span className="chica" style={{ display: 'block', color: 'var(--exito)', fontWeight: 600 }}>Pagada</span> : null)

/** Bloque de una lista del día (solicitudes, entran, salen, en casa, próximas), con su acción rápida. */
export default function ListaDia({ titulo, filas, vacio, alojamiento, accion, enlace, moneda }: Props) {
  return (
    <section className="tarjeta" style={{ display: 'grid', gap: 12, alignContent: 'start' }} aria-label={titulo}>
      <h2 className="subtitulo" style={{ fontSize: 20, display: 'flex', justifyContent: 'space-between', gap: 8 }}>{titulo}<span className="cuenta-hoy">{filas.length}</span></h2>
      {filas.length === 0 ? <p className="chica" style={{ margin: 0 }}>{vacio}</p> : (
        <ul className="lista-hoy">{filas.map((r) => (
          <li key={r.id} className="fila-hoy">
            <span><strong>{r.guests?.full_name ?? 'Huésped'}</strong>
              <span className="chica" style={{ display: 'block' }}>{r.rooms?.type_name ?? r.rooms?.name}{r.rooms?.name && r.rooms.type_name !== r.rooms.name ? ` (${r.rooms.name})` : ''} · {fecha(r.check_in)} al {fecha(r.check_out)} · {r.adults + r.children} pers.</span>
              {(accion === 'llego' || accion === 'saldo') && <Saldo r={r} moneda={moneda} />}
              {accion === 'llego' && r.status !== 'check_in' && <Rapido id={r.id} estado="check_in" texto="Llegó" clase="oscuro" />}
              {accion === 'se-fue' && r.status !== 'finalizada' && <Rapido id={r.id} estado="finalizada" texto="Se fue" confirmar="¿Marcar la salida? La unidad queda para limpiar." />}
            </span>
            <span style={{ display: 'grid', gap: 6, justifyItems: 'end' }}>
              <span className={`estado-res ${r.status}`}>{ESTADOS[r.status]}</span>
              {r.guests?.phone && <a className="chica" href={enlaceWhatsApp(r.guests.phone, `Hola ${r.guests.full_name.split(' ')[0]}! Te escribimos de ${alojamiento}.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
            </span>
          </li>
        ))}</ul>
      )}
      {enlace && <Link href={enlace[0]} className="chica">{enlace[1]}</Link>}
    </section>
  )
}
