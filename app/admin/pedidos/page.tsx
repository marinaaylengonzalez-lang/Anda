import Formulario from '@/components/Formulario'
import { supabaseServidor } from '@/lib/supabase'
import { getPlanes, precioArs } from '@/lib/datos'
import { ars, fecha } from '@/lib/formato'
import { cambiarPlan, registrarCobro } from '../acciones'

type Pedido = { id: string; created_at: string; org_id: string; alojamiento: string; plan_code: string; plan_name: string; notes: string | null; email: string | null; telefono: string | null }

export default async function Pedidos() {
  const sb = await supabaseServidor()
  const [{ data }, planes] = await Promise.all([sb.rpc('admin_pedidos'), getPlanes(sb)])
  const lista = (data ?? []) as Pedido[]
  return (
    <>
      <header><div><h1>Pedidos de plan</h1><p style={{ margin: '.4em 0 0' }}>Alojamientos que pidieron cambiar de plan desde su panel. Mientras no esté el cobro automático, coordinás el pago y lo activás acá.</p></div></header>
      {lista.length === 0 ? <div className="vacio"><p>No hay pedidos pendientes.</p></div> : lista.map((p) => {
        const plan = planes.find((x) => x.code === p.plan_code)
        const precio = plan ? precioArs(plan) : 0
        return (
          <section key={p.id} className="tarjeta" style={{ display: 'grid', gap: 10 }}>
            <h2 className="subtitulo" style={{ fontSize: 20 }}>{p.alojamiento} → {p.plan_name}{precio > 0 && ` · ${ars(precio)} por mes`}</h2>
            <p style={{ margin: 0 }}>{p.email}{p.telefono && <> · <a href={`https://wa.me/${p.telefono.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">{p.telefono}</a></>} · pedido el {fecha(p.created_at.slice(0, 10))}</p>
            {p.notes && <p style={{ margin: 0 }}>{p.notes}</p>}
            <div className="dos">
              <Formulario accion={registrarCobro} boton="Ya pagó: activar">
                <input type="hidden" name="org" value={p.org_id} /><input type="hidden" name="plan" value={p.plan_code} />
                <div className="fila">
                  <label>Monto cobrado (ARS)<input name="monto" inputMode="numeric" required defaultValue={precio} /></label>
                  <label>Meses<input name="meses" type="number" min={1} max={12} defaultValue={1} /></label>
                </div>
              </Formulario>
              <Formulario accion={cambiarPlan} boton="Darle prueba gratis">
                <input type="hidden" name="org" value={p.org_id} /><input type="hidden" name="plan" value={p.plan_code} /><input type="hidden" name="estado" value="prueba" />
                <label>Días de prueba<input name="dias" type="number" min={1} max={400} defaultValue={30} /></label>
              </Formulario>
            </div>
          </section>
        )
      })}
    </>
  )
}
