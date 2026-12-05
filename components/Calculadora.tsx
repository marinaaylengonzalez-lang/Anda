'use client'
import { useState } from 'react'

type P = { code: string; name: string; usd: number }
const ars = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })

/** Simulación: comisión que paga hoy vs. un plan fijo de ANDÁ. No es un ahorro garantizado. */
export default function Calculadora({ planes, cambio, inicial }: { planes: P[]; cambio: number; inicial: string }) {
  const [fact, setFact] = useState(5000000)
  const [reservas, setReservas] = useState(20)
  const [pct, setPct] = useState(15)
  const [plan, setPlan] = useState(inicial)
  const valido = fact >= 0 && fact <= 1e10 && reservas >= 1 && reservas <= 10000 && pct >= 0 && pct <= 50
  const sus = (planes.find((p) => p.code === plan)?.usd ?? 0) * cambio
  const com = (fact * pct) / 100
  const dif = com - sus
  const max = Math.max(com, sus, 1)

  return (
    <div className="dos">
      <form className="form tarjeta" onSubmit={(e) => e.preventDefault()} aria-label="Datos para la simulación">
        <label>Facturación mensual aproximada (ARS)<input type="number" inputMode="numeric" min={0} max={1e10} step={1000} value={fact} onChange={(e) => setFact(Number(e.target.value))} /></label>
        <label>Cantidad de reservas en el mes<input type="number" inputMode="numeric" min={1} max={10000} value={reservas} onChange={(e) => setReservas(Number(e.target.value))} /></label>
        <label>Comisión que pagás hoy en otras plataformas (%)<input type="number" inputMode="decimal" min={0} max={50} step={0.5} value={pct} onChange={(e) => setPct(Number(e.target.value))} /><span className="ayuda">Si no sabés el número exacto, 15% es una referencia habitual.</span></label>
        <label>Plan de ANDÁ<select value={plan} onChange={(e) => setPlan(e.target.value)}>{planes.map((p) => <option key={p.code} value={p.code}>{p.name} · USD {p.usd} (aprox. {ars.format(p.usd * cambio)})</option>)}</select></label>
        {!valido && <p className="aviso error" role="alert">Revisá los números: reservas entre 1 y 10.000 y comisión entre 0% y 50%.</p>}
      </form>
      <div style={{ display: 'grid', gap: 14 }} aria-live="polite">
        <div style={{ padding: 26, borderRadius: 'var(--radio)', background: 'var(--petroleo)', color: 'var(--gris)' }}>
          <span>{dif >= 0 ? 'Podrías ahorrar por mes' : 'Con estos números, el plan cuesta más'}</span>
          <strong style={{ display: 'block', fontSize: 'clamp(40px,6vw,64px)', fontWeight: 900, fontStretch: '115%', lineHeight: 1.05, color: dif >= 0 ? 'var(--turquesa)' : 'var(--ambar)' }}>{valido ? ars.format(Math.abs(dif)) : '—'}</strong>
          <span style={{ fontSize: 15, opacity: 0.85 }}>{valido && (dif >= 0 ? `Equivale a ${ars.format(dif * 12)} en un año. El plan se cubre desde ${ars.format(pct ? sus / (pct / 100) : 0)} de facturación mensual.` : 'Probá con un plan más chico o empezá con el plan gratis.')}</span>
        </div>
        <div className="tarjeta" style={{ display: 'grid', gap: 10 }}>
          {[['Comisión hoy', com, '#C4553A'], ['Plan ANDÁ', sus, 'var(--turquesa)']].map(([t, v, c]) => (
            <div key={t as string} style={{ display: 'grid', gridTemplateColumns: '8.5em minmax(0,1fr) auto', gap: 12, alignItems: 'center' }}>
              <span>{t}</span><div style={{ height: 16, borderRadius: 999, background: 'var(--gris)', overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', borderRadius: 999, width: `${((v as number) / max) * 100}%`, background: c as string }} /></div><b className="num">{ars.format(v as number)}</b>
            </div>
          ))}
          <p className="chica" style={{ margin: 0 }}>Comisión por reserva hoy: {ars.format(reservas ? com / reservas : 0)}</p>
        </div>
        <p className="chica" style={{ margin: 0 }}>Es una simulación con los datos que cargás, no un ahorro garantizado. No incluye costos de pasarelas de pago ni impuestos.</p>
      </div>
    </div>
  )
}
