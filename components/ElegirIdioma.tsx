'use client'
import { usePathname, useSearchParams } from 'next/navigation'

const OPCIONES = [{ c: 'es', t: 'ES', n: 'Español' }, { c: 'en', t: 'EN', n: 'English' }, { c: 'pt', t: 'PT', n: 'Português' }]

/** Selector de idioma: enlaces simples (funcionan sin JavaScript para el cambio en sí). */
export default function ElegirIdioma({ actual }: { actual: string }) {
  const ruta = usePathname()
  const qs = useSearchParams().toString()
  const volver = encodeURIComponent(ruta + (qs ? `?${qs}` : ''))
  return (
    <span className="idiomas" role="group" aria-label="Idioma / Language / Idioma">
      {OPCIONES.map((o) => o.c === actual
        ? <b key={o.c} aria-current="true" title={o.n}>{o.t}</b>
        : <a key={o.c} href={`/idioma?l=${o.c}&volver=${volver}`} hrefLang={o.c} lang={o.c} title={o.n}>{o.t}</a>)}
    </span>
  )
}
