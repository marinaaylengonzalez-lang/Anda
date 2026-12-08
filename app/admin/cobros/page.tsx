import { supabaseServidor } from '@/lib/supabase'
import { ars, fecha } from '@/lib/formato'

type C = { fecha: string; alojamiento: string | null; plan: string; monto: number; proveedor: string; referencia: string | null }

export default async function Cobros() {
  const sb = await supabaseServidor()
  const { data, error } = await sb.rpc('admin_cobros')
  const lista = (data ?? []) as C[]
  const mes = new Date().toISOString().slice(0, 7)
  const delMes = lista.filter((c) => c.fecha.slice(0, 7) === mes).reduce((t, c) => t + Number(c.monto), 0)
  return (
    <>
      <header><div><h1>Cobros de planes</h1><p style={{ margin: '.4em 0 0' }}>Los de Mercado Pago se registran solos; los manuales, desde Alojamientos.</p></div></header>
      <div className="kpis"><div className="kpi"><span>Cobrado este mes</span><strong>{ars(delMes)}</strong></div><div className="kpi"><span>Cobros registrados</span><strong>{lista.length}</strong></div></div>
      {error && <p className="aviso error" role="alert">No pudimos cargar los cobros.</p>}
      {lista.length === 0 ? <div className="vacio"><p>Todavía no hay cobros.</p></div> : (
        <div className="tabla"><table><thead><tr><th>Fecha</th><th>Alojamiento</th><th>Plan</th><th className="num">Monto</th><th>Medio</th></tr></thead><tbody>
          {lista.map((c, i) => <tr key={i}><td>{fecha(c.fecha.slice(0, 10))}</td><td>{c.alojamiento ?? '—'}</td><td>{c.plan}</td><td className="num">{ars(Number(c.monto))}</td><td>{c.proveedor === 'mercadopago' ? 'Mercado Pago' : 'Manual'}</td></tr>)}
        </tbody></table></div>
      )}
    </>
  )
}
