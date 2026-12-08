'use client'
import { useEffect, useRef, useState } from 'react'
import { dinero, desglose } from '@/lib/formato'
import type { Idioma, Txt } from '@/lib/idioma-textos'
import type { Cotizacion as Cot } from '@/app/alojamiento/[slug]/acciones'

/** Muestra el total de la estadía apenas el viajero elige habitación y fechas. Lee el formulario que lo contiene. */
export default function Cotizacion({ cotizar, l, moneda = 'ARS' }: { cotizar: (fd: FormData) => Promise<Cot>; l: Idioma; moneda?: string }) {
  const t = (x: Txt) => x[l]
  const ref = useRef<HTMLParagraphElement>(null)
  const [c, setC] = useState<Cot>(null)
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    const form = ref.current?.closest('form')
    if (!form) return
    let espera: ReturnType<typeof setTimeout>, turno = 0
    const calcular = () => {
      clearTimeout(espera)
      espera = setTimeout(async () => {
        const fd = new FormData(form)
        if (!fd.get('habitacion') || !fd.get('entrada') || !fd.get('salida')) { setC(null); return }
        const mio = ++turno
        setCargando(true)
        const r = await cotizar(fd).catch(() => null)
        if (mio === turno) { setC(r); setCargando(false) }
      }, 350)
    }
    form.addEventListener('change', calcular)
    calcular()
    return () => { clearTimeout(espera); form.removeEventListener('change', calcular) }
  }, [cotizar])

  const extras = c ? [c.plan, c.promo && `${c.promo} −${Number(c.descuento)}%`, c.socio && `${t({ es: 'Descuento RentalMundo', en: 'RentalMundo discount', pt: 'Desconto RentalMundo' })} −${Number(c.socio)}%`].filter(Boolean) : []
  return (
    <p ref={ref} className="cotizacion" aria-live="polite">
      {c ? <>
        <span>{c.noches} {c.noches === 1 ? t({ es: 'noche', en: 'night', pt: 'noite' }) : t({ es: 'noches', en: 'nights', pt: 'noites' })} · {t({ es: 'Total', en: 'Total', pt: 'Total' })}</span>
        <strong>{dinero(c.total, moneda)}</strong>
        {(extras.length > 0 || desglose(c.total, c.limpieza, c.iva, c.iva_modo, moneda)) && <small>{[...extras, ...(desglose(c.total, c.limpieza, c.iva, c.iva_modo, moneda) ?? [])].join(' · ')}</small>}
      </> : <span className="chica">{cargando ? t({ es: 'Calculando…', en: 'Calculating…', pt: 'Calculando…' }) : t({ es: 'Elegí habitación y fechas para ver el total.', en: 'Pick a room and dates to see the total.', pt: 'Escolha quarto e datas para ver o total.' })}</span>}
    </p>
  )
}
