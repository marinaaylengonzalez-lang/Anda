import Link from 'next/link'
import { supabaseServidor } from '@/lib/supabase'
import { ars } from '@/lib/formato'

type Plan = { code: string; name: string; precio: number; activas: number; prueba: number }
type Metricas = Record<string, number> & { planes: Plan[] }

export default async function Resumen() {
  const sb = await supabaseServidor()
  const { data, error } = await sb.rpc('admin_metricas')
  if (error || !data) return <p className="aviso error">No pudimos cargar las métricas. ¿Corriste la migración 007?</p>
  const m = data as Metricas
  const pagos = m.planes.filter((p) => p.precio > 0)
  const ingreso = pagos.reduce((t, p) => t + p.activas * Number(p.precio), 0)
  const enPrueba = pagos.reduce((t, p) => t + p.prueba, 0)
  const pendientes = [
    m.reclamos_pendientes > 0 && <li key="r"><Link href="/admin/reclamos">{m.reclamos_pendientes} {m.reclamos_pendientes === 1 ? 'reclamo de ficha' : 'reclamos de fichas'} por revisar</Link></li>,
    m.pedidos_pendientes > 0 && <li key="p"><Link href="/admin/pedidos">{m.pedidos_pendientes} {m.pedidos_pendientes === 1 ? 'pedido de plan' : 'pedidos de plan'} por activar</Link></li>,
    m.canales_con_error > 0 && <li key="c">{m.canales_con_error} {m.canales_con_error === 1 ? 'calendario de canal con error' : 'calendarios de canales con error'} (los ve cada alojamiento en su panel)</li>,
  ].filter(Boolean)

  return (
    <>
      <header><div><h1>Resumen</h1><p style={{ margin: '.4em 0 0' }}>Datos en vivo de la base. Los del mes cuentan desde el día 1.</p></div></header>
      {pendientes.length > 0 && <section className="tarjeta" style={{ borderLeft: '6px solid var(--ambar)' }}><h2 className="subtitulo" style={{ fontSize: 20 }}>Para hacer</h2><ul style={{ margin: '8px 0 0' }}>{pendientes}</ul></section>}

      <h2 className="subtitulo" style={{ fontSize: 22, margin: 0 }}>Ingresos</h2>
      <div className="kpis">
        <div className="kpi"><span>Ingreso mensual (planes pagos activos)</span><strong>{ars(ingreso)}</strong></div>
        <div className="kpi"><span>Alojamientos que pagan</span><strong>{pagos.reduce((t, p) => t + p.activas, 0)}</strong></div>
        <div className="kpi"><span>En prueba gratis</span><strong>{enPrueba}</strong></div>
        <div className="kpi"><span>Ofrecen descuento RentalMundo</span><strong>{m.con_descuento_anda}</strong></div>
      </div>
      <div className="tabla"><table>
        <thead><tr><th>Plan</th><th className="num">Precio</th><th className="num">Activos</th><th className="num">En prueba</th><th className="num">Ingreso mensual</th></tr></thead>
        <tbody>{m.planes.map((p) => <tr key={p.code}><td>{p.name}</td><td className="num">{p.precio > 0 ? ars(p.precio) : 'Gratis'}</td><td className="num">{p.activas}</td><td className="num">{p.prueba}</td><td className="num">{p.precio > 0 ? ars(p.activas * Number(p.precio)) : '—'}</td></tr>)}</tbody>
      </table></div>

      <h2 className="subtitulo" style={{ fontSize: 22, margin: 0 }}>Oferta</h2>
      <div className="kpis">
        <div className="kpi"><span>Alojamientos publicados</span><strong>{m.publicados}</strong></div>
        <div className="kpi"><span>En borrador</span><strong>{m.borradores}</strong></div>
        <div className="kpi"><span>Perfiles informativos sin reclamar</span><strong>{m.informativos}</strong></div>
        <div className="kpi"><span>Alojamientos nuevos este mes</span><strong>{m.alojamientos_mes}</strong></div>
      </div>

      <h2 className="subtitulo" style={{ fontSize: 22, margin: 0 }}>Viajeros y reservas</h2>
      <div className="kpis">
        <div className="kpi"><span>Viajeros con cuenta</span><strong>{m.viajeros}</strong></div>
        <div className="kpi"><span>Cuentas nuevas este mes</span><strong>{m.viajeros_mes}</strong></div>
        <div className="kpi"><span>Reservas este mes</span><strong>{m.reservas_mes}</strong></div>
        <div className="kpi"><span>Pedidas online en RentalMundo</span><strong>{m.reservas_online_mes}</strong></div>
        <div className="kpi"><span>Online sin cuenta</span><strong>{m.reservas_sin_cuenta_mes}</strong></div>
        <div className="kpi"><span>Valor de las reservas del mes</span><strong>{ars(m.valor_reservas_mes)}</strong></div>
      </div>
      <p className="chica" style={{ margin: 0 }}>El valor de las reservas es lo que se mueve entre viajeros y alojamientos: RentalMundo no cobra comisión sobre eso. Sirve para mostrar en ventas cuánto se ahorran los alojamientos.</p>
    </>
  )
}
