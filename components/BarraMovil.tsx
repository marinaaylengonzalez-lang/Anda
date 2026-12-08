'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

const Icono = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
const ICONOS = {
  hoy: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  calendario: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  mas: 'M12 5v14M5 12h14',
  reservas: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  menu: 'M4 7h16M4 12h16M4 17h16',
}

/** Barra de abajo del panel en el celular: lo que se usa todos los días a un toque, y el menú completo en una hoja. */
export default function BarraMovil({ pendientes, soloLimpieza, inicio = ['/business', 'Hoy'], children }: { pendientes: number; soloLimpieza?: boolean; inicio?: [string, string]; children: React.ReactNode }) {
  const ruta = usePathname()
  const hoja = useRef<HTMLDialogElement>(null)
  useEffect(() => { hoja.current?.close() }, [ruta])
  const actual = (href: string, exacto = false) => (exacto ? ruta === href : ruta === href || ruta.startsWith(href + '/')) ? 'page' as const : undefined

  return (
    <>
      <nav className="tabbar" aria-label="Accesos rápidos">
        {soloLimpieza ? <Link href="/business/limpieza" aria-current={actual('/business/limpieza')}><Icono d={ICONOS.hoy} />Limpieza</Link> : <>
        <Link href={inicio[0]} aria-current={actual(inicio[0], true)}><Icono d={ICONOS.hoy} />{inicio[1]}</Link>
        <Link href="/business/calendario" aria-current={actual('/business/calendario')}><Icono d={ICONOS.calendario} />Calendario</Link>
        <Link href="/business/reservas/nueva" className="boton-nueva" aria-current={actual('/business/reservas/nueva')}><span className="circulo"><Icono d={ICONOS.mas} /></span>Reserva</Link>
        <Link href="/business/reservas" aria-current={ruta === '/business/reservas' ? 'page' : undefined}>
          <Icono d={ICONOS.reservas} />Reservas
          {pendientes > 0 && <span className="badge" aria-label={`${pendientes} solicitudes por responder`}>{pendientes}</span>}
        </Link></>}
        <button type="button" onClick={() => hoja.current?.showModal()} aria-haspopup="dialog"><Icono d={ICONOS.menu} />Más</button>
      </nav>
      <dialog ref={hoja} className="hoja" aria-label="Menú del panel"
        onClick={(e) => { if (e.target === hoja.current || (e.target as HTMLElement).closest('a')) hoja.current?.close() }}>
        <div className="hoja-cab"><strong>Menú</strong><button type="button" className="cerrar" onClick={() => hoja.current?.close()} aria-label="Cerrar menú">✕</button></div>
        {children}
      </dialog>
    </>
  )
}
