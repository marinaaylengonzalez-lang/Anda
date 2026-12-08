import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { plata, enlaceWhatsApp, fecha } from '@/lib/formato'

type Huesped = { nombre: string; email: string | null; telefono: string | null; estadias: number; noches: number; total: number; ultima: string | null; proxima: string | null; vuelve: boolean }

export default async function Huespedes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  const ars = plata(est.moneda) // precios en la moneda del alojamiento (pesos o reales)
  if (!tiene('crm')) {
    const plan = planQueIncluye(await getPlanes(sb), 'crm')
    return (<><header><h1>Huéspedes</h1></header><Bloqueado funcion="La ficha de huéspedes" plan={plan?.name} detalle="Cada huésped una sola vez, con todas sus estadías, cuántas noches se quedó, cuánto gastó y si ya tiene otra reserva. Sabés quién vuelve y le escribís por WhatsApp con un toque." /></>)
  }
  const q = ((await searchParams).q ?? '').trim().slice(0, 80)
  const { data, error } = await sb.rpc('mis_huespedes', { p_est: est.id, p_buscar: q || null })
  const lista = (data ?? []) as Huesped[]
  const vuelven = lista.filter((h) => h.vuelve).length

  return (
    <>
      <header><div><h1>Huéspedes</h1><p style={{ margin: '.4em 0 0' }}>Todos los que se alojaron o tienen reserva, sin repetidos.</p></div><a className="btn linea chico" href="/business/exportar/huespedes" download>Descargar planilla</a></header>
      <div className="kpis">
        <div className="kpi"><span>Huéspedes</span><strong>{lista.length}</strong></div>
        <div className="kpi"><span>Volvieron más de una vez</span><strong>{vuelven}</strong></div>
        <div className="kpi"><span>Gastaron en total</span><strong>{ars(lista.reduce((s, h) => s + Number(h.total), 0))}</strong></div>
      </div>
      <form className="form" method="get" role="search" style={{ maxWidth: 480 }}>
        <label>Buscar por nombre, email o teléfono<input name="q" type="search" maxLength={80} defaultValue={q} /></label>
        <div><button className="btn oscuro chico" type="submit">Buscar</button></div>
      </form>
      {error && <p className="aviso error" role="alert">{error.message}</p>}
      {lista.length === 0 ? <div className="vacio"><p>{q ? 'No hay huéspedes con esa búsqueda.' : 'Todavía no tenés huéspedes. Aparecen cuando cargás o recibís reservas.'}</p></div> : (
        <div className="tabla" tabIndex={0} aria-label="Lista de huéspedes">
          <table className="comparar" style={{ minWidth: 720 }}>
            <thead><tr><th scope="col">Huésped</th><th scope="col">Estadías</th><th scope="col">Noches</th><th scope="col">Gastó</th><th scope="col">Última</th><th scope="col">Próxima</th><th scope="col">Contacto</th></tr></thead>
            <tbody>{lista.map((h, i) => (
              <tr key={i}>
                <th scope="row" style={{ fontWeight: 600 }}>{h.nombre}{h.vuelve && <> <span className="sello ok">Vuelve</span></>}</th>
                <td>{h.estadias}</td><td>{h.noches}</td><td>{ars(h.total)}</td>
                <td>{h.ultima ? fecha(h.ultima) : '—'}</td><td>{h.proxima ? fecha(h.proxima) : '—'}</td>
                <td>{h.telefono && <a href={enlaceWhatsApp(h.telefono, `Hola ${h.nombre.split(' ')[0]}! Te escribimos de ${est.name}.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}{h.telefono && h.email && ' · '}{h.email && <a href={`mailto:${h.email}`}>Email</a>}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      <p className="chica" style={{ margin: 0 }}>Usá estos datos solo para atender a tus huéspedes. Para mandar promociones, pediles permiso antes.</p>
    </>
  )
}
