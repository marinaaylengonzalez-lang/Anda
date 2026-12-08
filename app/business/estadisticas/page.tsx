import Link from 'next/link'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { plata, fecha } from '@/lib/formato'

type Est = {
  dias: number
  visitas?: { vistas: number; whatsapp: number; web: number; vistas_antes: number; whatsapp_antes: number; posicion: number; en_ciudad: number; serie: { dia: string; vistas: number; whatsapp: number }[] }
  reservas?: { solicitudes: number; confirmadas_online: number; total: number; canceladas: number; con_descuento_anda: number }
  ocupacion?: { unidades: number; noches: number; ocupacion: number | null; proximos_30: number | null; ingresos: number; tarifa_promedio: number | null
    estadia_promedio: number | null; anticipacion: number | null; por_tipo: { tipo: string; noches: number; ingresos: number }[]; por_origen: { origen: string; reservas: number; ingresos: number }[] }
}

const ORIGEN: Record<string, string> = { anda: 'RentalMundo', manual: 'Manual', whatsapp: 'WhatsApp', telefono: 'Teléfono', otro: 'Otro' }
const PERIODOS = [7, 30, 90]
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '—')
const cambio = (ahora: number, antes: number) => (antes > 0 ? `${ahora >= antes ? '+' : ''}${Math.round(((ahora - antes) / antes) * 100)}% que el período anterior` : 'Sin datos del período anterior')

function Tabla({ titulo, filas, ars }: { titulo: string; filas: [string, string, number][]; ars: (n: number) => string }) {
  return (
    <div className="tabla" tabIndex={0}>
      <table className="comparar">
        <caption className="chica" style={{ textAlign: 'left' }}>{titulo}</caption>
        <tbody>{filas.length === 0 ? <tr><td>Sin estadías en el período</td></tr>
          : filas.map(([a, b, c]) => <tr key={a}><th scope="row" style={{ fontWeight: 500 }}>{a}</th><td>{b}</td><td>{ars(c)}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

export default async function Estadisticas({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  const ars = plata(est.moneda) // precios en la moneda del alojamiento (pesos o reales)
  const pedido = Number((await searchParams).dias)
  const dias = PERIODOS.includes(pedido) ? pedido : 30
  const [{ data }, planes] = await Promise.all([sb.rpc('estadisticas_alojamiento', { p_est: est.id, p_dias: dias }), getPlanes(sb)])
  const e = (data ?? { dias }) as Est
  const desde = (f: string) => planQueIncluye(planes, f)?.name
  const v = e.visitas, r = e.reservas, o = e.ocupacion
  const maximo = Math.max(1, ...(v?.serie ?? []).map((d) => d.vistas))

  return (
    <>
      <header><div><h1>Estadísticas</h1><p style={{ margin: '.4em 0 0' }}>Cómo te encuentran los viajeros y qué te dejan tus reservas.</p></div></header>
      <nav aria-label="Período" style={{ display: 'flex', gap: 8 }}>
        {PERIODOS.map((d) => <Link key={d} className={`btn chico ${d === dias ? 'oscuro' : 'linea'}`} href={`/business/estadisticas?dias=${d}`} aria-current={d === dias ? 'page' : undefined}>Últimos {d} días</Link>)}
      </nav>

      {v ? (
        <section className="tarjeta" style={{ display: 'grid', gap: 14 }} aria-labelledby="t-vis">
          <h2 id="t-vis" className="subtitulo" style={{ fontSize: 22 }}>Tu ficha en RentalMundo</h2>
          <div className="kpis">
            <div className="kpi"><span>Visitas a tu ficha</span><strong>{v.vistas}</strong><small className="chica">{cambio(v.vistas, v.vistas_antes)}</small></div>
            <div className="kpi"><span>Consultas por WhatsApp</span><strong>{v.whatsapp}</strong><small className="chica">{cambio(v.whatsapp, v.whatsapp_antes)}</small></div>
            <div className="kpi"><span>Visitas a tu web</span><strong>{v.web}</strong></div>
            <div className="kpi"><span>De cada 100 visitas te escriben</span><strong>{pct(v.whatsapp, v.vistas)}</strong></div>
            <div className="kpi"><span>Tu lugar en {v.en_ciudad > 1 ? 'tu ciudad' : 'el buscador'}</span><strong>{v.posicion} de {v.en_ciudad}</strong></div>
          </div>
          {v.serie.length > 0 && (
            <figure style={{ margin: 0 }}>
              <figcaption className="chica">Visitas por día</figcaption>
              <ol className="barras">{v.serie.map((d) => (
                <li key={d.dia} style={{ ['--alto' as string]: `${Math.round((d.vistas / maximo) * 100)}%` }}>
                  <span className="sr">{fecha(d.dia)}: {d.vistas} visitas, {d.whatsapp} consultas por WhatsApp</span>
                </li>))}</ol>
            </figure>
          )}
          {v.posicion > 1 && <p className="aviso info" style={{ margin: 0 }}>Para subir en los resultados: pasá a un plan superior u ofrecé el <Link href="/business/tarifas">descuento RentalMundo</Link>, que te sube un escalón.</p>}
        </section>
      ) : <Bloqueado funcion="Ver cuántos viajeros visitan tu ficha" plan={desde('estadisticas_basicas')} detalle="Visitas a tu ficha, consultas por WhatsApp, clics a tu web y en qué lugar aparecés en tu ciudad, día por día." />}

      {r ? (
        <section className="tarjeta" style={{ display: 'grid', gap: 14 }} aria-labelledby="t-res">
          <h2 id="t-res" className="subtitulo" style={{ fontSize: 22 }}>Reservas creadas en el período</h2>
          <div className="kpis">
            <div className="kpi"><span>Reservas</span><strong>{r.total}</strong></div>
            <div className="kpi"><span>Solicitudes online</span><strong>{r.solicitudes}</strong></div>
            <div className="kpi"><span>Solicitudes confirmadas</span><strong>{pct(r.confirmadas_online, r.solicitudes)}</strong></div>
            <div className="kpi"><span>Con descuento RentalMundo</span><strong>{r.con_descuento_anda}</strong></div>
            <div className="kpi"><span>Canceladas</span><strong>{r.canceladas}</strong></div>
          </div>
          <p className="chica" style={{ margin: 0 }}>Comisión que no pagaste: <strong>$0 de comisión en RentalMundo</strong> contra alrededor del 15% en las grandes plataformas.</p>
        </section>
      ) : tiene('estadisticas_basicas') && <Bloqueado funcion="Medir tus reservas" plan={desde('estadisticas_reservas')} detalle="Cuántas solicitudes llegan, cuántas confirmás y cuántas vienen por el descuento RentalMundo." />}

      {o ? (
        <section className="tarjeta" style={{ display: 'grid', gap: 14 }} aria-labelledby="t-ocu">
          <h2 id="t-ocu" className="subtitulo" style={{ fontSize: 22 }}>Ocupación e ingresos</h2>
          <div className="kpis">
            <div className="kpi"><span>Ocupación</span><strong>{o.ocupacion != null ? `${o.ocupacion}%` : '—'}</strong><small className="chica">{o.noches} noches vendidas · {o.unidades} unidades</small></div>
            <div className="kpi"><span>Próximos 30 días</span><strong>{o.proximos_30 != null ? `${o.proximos_30}%` : '—'}</strong><small className="chica">ya vendido</small></div>
            <div className="kpi"><span>Ingresos por estadías</span><strong>{ars(o.ingresos)}</strong></div>
            <div className="kpi"><span>Tarifa promedio por noche</span><strong>{o.tarifa_promedio != null ? ars(o.tarifa_promedio) : '—'}</strong></div>
            <div className="kpi"><span>Estadía promedio</span><strong>{o.estadia_promedio != null ? `${Number(o.estadia_promedio).toLocaleString('es-AR')} noches` : '—'}</strong></div>
            <div className="kpi"><span>Reservan con</span><strong>{o.anticipacion != null ? `${o.anticipacion} días` : '—'}</strong><small className="chica">de anticipación</small></div>
          </div>
          <div className="dos">
            <Tabla ars={ars} titulo="Por tipo de habitación" filas={o.por_tipo.map((x) => [x.tipo, `${x.noches} noches`, x.ingresos])} />
            <Tabla ars={ars} titulo="Por origen de la reserva" filas={o.por_origen.map((x) => [ORIGEN[x.origen] ?? x.origen, `${x.reservas} reservas`, x.ingresos])} />
          </div>
          <p className="chica" style={{ margin: 0 }}>Los ingresos se reparten por noche: una estadía que cruza el período cuenta solo las noches de adentro.</p>
        </section>
      ) : tiene('estadisticas_reservas') && <Bloqueado funcion="Ocupación, ingresos y tarifa promedio" plan={desde('reportes_ocupacion')} detalle="Qué porcentaje vendiste, cuánto te dejó cada tipo de habitación, de dónde vienen tus reservas y cuánto tenés vendido para el próximo mes." />}
    </>
  )
}
