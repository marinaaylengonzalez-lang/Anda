import { traductor, type Idioma } from '@/lib/idioma-textos'

const MESES: Record<Idioma, string[]> = {
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
}
const DIAS: Record<Idioma, string[]> = { es: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], pt: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] }

/** Dos meses con los días sin lugar tachados, para que el viajero elija fechas que sí están libres. Sin JavaScript. */
export default function CalendarioLibre({ completos, hoy, l }: { completos: string[]; hoy: string; l: Idioma }) {
  const t = traductor(l)
  const llenos = new Set(completos)
  const [y, m] = hoy.split('-').map(Number)
  const meses = [0, 1].map((k) => { const d = new Date(Date.UTC(y, m - 1 + k, 1)); return [d.getUTCFullYear(), d.getUTCMonth()] as const })
  return (
    <div className="cal-libre">
      {meses.map(([a, mes]) => {
        const total = new Date(Date.UTC(a, mes + 1, 0)).getUTCDate()
        const blancos = (new Date(Date.UTC(a, mes, 1)).getUTCDay() + 6) % 7
        return (
          <table key={`${a}-${mes}`}>
            <caption>{MESES[l][mes]} {a}</caption>
            <thead><tr>{DIAS[l].map((d, i) => <th key={i} scope="col" abbr={d}>{d}</th>)}</tr></thead>
            <tbody>{Array.from({ length: Math.ceil((blancos + total) / 7) }, (_, f) => (
              <tr key={f}>{Array.from({ length: 7 }, (_, c) => {
                const n = f * 7 + c - blancos + 1
                if (n < 1 || n > total) return <td key={c} />
                const dia = `${a}-${String(mes + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`
                const estado = dia < hoy ? 'pasado' : llenos.has(dia) ? 'lleno' : 'libre'
                return <td key={c} className={estado}><span aria-label={estado === 'lleno' ? `${n}: ${t({ es: 'sin lugar', en: 'fully booked', pt: 'sem vagas' })}` : undefined}>{n}</span></td>
              })}</tr>
            ))}</tbody>
          </table>
        )
      })}
      <p className="chica" style={{ margin: 0, gridColumn: '1 / -1' }}><span className="muestra lleno" aria-hidden="true" /> {t({ es: 'Sin lugar', en: 'Fully booked', pt: 'Sem vagas' })} · <span className="muestra libre" aria-hidden="true" /> {t({ es: 'Con lugar en al menos una habitación', en: 'At least one room available', pt: 'Pelo menos um quarto livre' })}</p>
    </div>
  )
}
