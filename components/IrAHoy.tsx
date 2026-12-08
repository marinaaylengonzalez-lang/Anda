'use client'
import { useEffect } from 'react'

/** Al abrir el calendario, lo desplaza para que el día de hoy quede a la vista (sobre todo en el celular). */
export default function IrAHoy() {
  useEffect(() => {
    const caja = document.querySelector<HTMLElement>('.calendario')
    const hoy = caja?.querySelector<HTMLElement>('th.es-hoy')
    if (caja && hoy) caja.scrollLeft = Math.max(hoy.offsetLeft - 220, 0)
  }, [])
  return null
}
