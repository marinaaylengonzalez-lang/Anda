'use client'
import { useState } from 'react'
import type { Idioma } from '@/lib/idioma-textos'

type P = { code: string; name: string; ars: number }
const ars = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })

/** Simulación: comisión que paga hoy vs. un plan fijo de RentalMundo. No es un ahorro garantizado. */
export default function Calculadora({ planes, inicial, l = 'es' }: { planes: P[]; inicial: string; l?: Idioma }) {
  const t = (x: Record<Idioma, string>) => x[l]
  const [fact, setFact] = useState(5000000)
  const [reservas, setReservas] = useState(20)
  const [pct, setPct] = useState(15)
  const [plan, setPlan] = useState(inicial)
  const valido = fact >= 0 && fact <= 1e10 && reservas >= 1 && reservas <= 10000 && pct >= 0 && pct <= 50
  const sus = planes.find((p) => p.code === plan)?.ars ?? 0
  const com = (fact * pct) / 100
  const dif = com - sus
  const max = Math.max(com, sus, 1)

  return (
    <div className="dos">
      <form className="form tarjeta" onSubmit={(e) => e.preventDefault()} aria-label={t({ es: 'Datos para la simulación', pt: 'Dados para a simulação', en: 'Simulation inputs' })}>
        <label>{t({ es: 'Facturación mensual aproximada (ARS)', pt: 'Faturamento mensal aproximado (ARS)', en: 'Approximate monthly revenue (ARS)' })}<input type="number" inputMode="numeric" min={0} max={1e10} step={1000} value={fact} onChange={(e) => setFact(Number(e.target.value))} /></label>
        <label>{t({ es: 'Cantidad de reservas en el mes', pt: 'Quantidade de reservas no mês', en: 'Bookings per month' })}<input type="number" inputMode="numeric" min={1} max={10000} value={reservas} onChange={(e) => setReservas(Number(e.target.value))} /></label>
        <label>{t({ es: 'Comisión que pagás hoy en otras plataformas (%)', pt: 'Comissão que você paga hoje em outras plataformas (%)', en: 'Commission you pay on other platforms today (%)' })}<input type="number" inputMode="decimal" min={0} max={50} step={0.5} value={pct} onChange={(e) => setPct(Number(e.target.value))} /><span className="ayuda">{t({ es: 'Si no sabés el número exacto, 15% es una referencia habitual.', pt: 'Se não souber o número exato, 15% é uma referência comum.', en: 'If you’re not sure, 15% is a common reference.' })}</span></label>
        <label>{t({ es: 'Plan de RentalMundo', pt: 'Plano do RentalMundo', en: 'RentalMundo plan' })}<select value={plan} onChange={(e) => setPlan(e.target.value)}>{planes.map((p) => <option key={p.code} value={p.code}>{p.name} · {ars.format(p.ars)} {t({ es: 'por mes', pt: 'por mês', en: 'per month' })}</option>)}</select></label>
        {!valido && <p className="aviso error" role="alert">{t({ es: 'Revisá los números: reservas entre 1 y 10.000 y comisión entre 0% y 50%.', pt: 'Revise os números: reservas entre 1 e 10.000 e comissão entre 0% e 50%.', en: 'Check the numbers: bookings between 1 and 10,000 and commission between 0% and 50%.' })}</p>}
      </form>
      <div style={{ display: 'grid', gap: 14 }} aria-live="polite">
        <div style={{ padding: 26, borderRadius: 'var(--radio)', background: 'var(--petroleo)', color: 'var(--gris)' }}>
          <span>{dif >= 0 ? t({ es: 'Podrías ahorrar por mes', pt: 'Você poderia economizar por mês', en: 'You could save per month' }) : t({ es: 'Con estos números, el plan cuesta más', pt: 'Com esses números, o plano custa mais', en: 'With these numbers, the plan costs more' })}</span>
          <strong style={{ display: 'block', fontSize: 'clamp(40px,6vw,64px)', fontWeight: 800, lineHeight: 1.05, color: dif >= 0 ? 'var(--ambar)' : '#FFD5A3' }}>{valido ? ars.format(Math.abs(dif)) : '—'}</strong>
          <span style={{ fontSize: 15, opacity: 0.85 }}>{valido && (dif >= 0 ? t({ es: `Equivale a ${ars.format(dif * 12)} en un año. El plan se cubre desde ${ars.format(pct ? sus / (pct / 100) : 0)} de facturación mensual.`, pt: `Equivale a ${ars.format(dif * 12)} em um ano. O plano se paga a partir de ${ars.format(pct ? sus / (pct / 100) : 0)} de faturamento mensal.`, en: `That’s ${ars.format(dif * 12)} a year. The plan pays for itself from ${ars.format(pct ? sus / (pct / 100) : 0)} in monthly revenue.` }) : t({ es: 'Probá con un plan más chico o empezá con el plan gratis.', pt: 'Tente um plano menor ou comece com o plano grátis.', en: 'Try a smaller plan or start with the free one.' }))}</span>
        </div>
        <div className="tarjeta" style={{ display: 'grid', gap: 10 }}>
          {[[t({ es: 'Comisión hoy', pt: 'Comissão hoje', en: 'Commission today' }), com, '#C4553A'], [t({ es: 'Plan RentalMundo', pt: 'Plano RentalMundo', en: 'RentalMundo plan' }), sus, 'var(--turquesa)']].map(([t, v, c]) => (
            <div key={t as string} style={{ display: 'grid', gridTemplateColumns: '8.5em minmax(0,1fr) auto', gap: 12, alignItems: 'center' }}>
              <span>{t}</span><div style={{ height: 16, borderRadius: 999, background: 'var(--gris)', overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', borderRadius: 999, width: `${((v as number) / max) * 100}%`, background: c as string }} /></div><b className="num">{ars.format(v as number)}</b>
            </div>
          ))}
          <p className="chica" style={{ margin: 0 }}>{t({ es: 'Comisión por reserva hoy', pt: 'Comissão por reserva hoje', en: 'Commission per booking today' })}: {ars.format(reservas ? com / reservas : 0)}</p>
        </div>
        <p className="chica" style={{ margin: 0 }}>{t({ es: 'Es una simulación con los datos que cargás, no un ahorro garantizado. No incluye costos de pasarelas de pago ni impuestos.', pt: 'É uma simulação com os dados que você informa, não uma economia garantida. Não inclui custos de meios de pagamento nem impostos.', en: 'This is a simulation with your numbers, not guaranteed savings. It doesn’t include payment fees or taxes.' })}</p>
      </div>
    </div>
  )
}
