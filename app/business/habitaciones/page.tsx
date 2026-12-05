import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { ars } from '@/lib/formato'
import { guardarHabitacion } from '../acciones'

type Hab = { id: string; name: string; capacity: number; beds: string | null; description: string | null; base_price_ars: number | null; active: boolean }

function Campos({ h }: { h?: Hab }) {
  return (
    <>
      {h && <input type="hidden" name="id" value={h.id} />}
      <div className="fila">
        <label>Nombre<input name="name" required maxLength={80} defaultValue={h?.name} placeholder="Ej.: Cabaña 1, Doble superior" /></label>
        <label>Capacidad (personas)<input name="capacity" type="number" required min={1} max={30} defaultValue={h?.capacity ?? 2} /></label>
        <label>Precio por noche (ARS)<input name="base_price_ars" type="number" min={0} step={100} defaultValue={h?.base_price_ars ?? ''} /></label>
      </div>
      <label>Camas<input name="beds" maxLength={120} defaultValue={h?.beds ?? ''} placeholder="Ej.: 1 matrimonial y 2 individuales" /></label>
      <label>Descripción<textarea name="description" maxLength={1500} defaultValue={h?.description ?? ''} style={{ minHeight: 80 }} /></label>
      <label>Estado<select name="active" defaultValue={h?.active === false ? 'no' : 'si'}><option value="si">Activa (se puede reservar)</option><option value="no">Pausada</option></select></label>
    </>
  )
}

export default async function Habitaciones() {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('reservas')) {
    const plan = planQueIncluye(await getPlanes(sb), 'reservas')
    return (<><header><h1>Habitaciones</h1></header><Bloqueado funcion="La gestión de habitaciones" plan={plan?.name} detalle="Cargá cada habitación o cabaña con su capacidad y precio. Son la base del calendario y de las reservas online." /></>)
  }
  const { data } = await sb.from('rooms').select('id, name, capacity, beds, description, base_price_ars, active').eq('establishment_id', est.id).order('name')
  const habitaciones = (data ?? []) as Hab[]

  return (
    <>
      <header><div><h1>Habitaciones</h1><p style={{ margin: '.4em 0 0' }}>{habitaciones.length} cargadas. El precio por noche es el que ve el viajero en tu ficha.</p></div></header>
      {habitaciones.length === 0 && <p className="aviso info">Todavía no cargaste habitaciones. Empezá por la primera: con eso ya podés recibir reservas.</p>}
      {habitaciones.map((h) => (
        <details key={h.id} className="caja">
          <summary><span>{h.name} · hasta {h.capacity} personas</span><span>{h.active ? ars(h.base_price_ars) : 'Pausada'}</span></summary>
          <div><Formulario accion={guardarHabitacion} boton="Guardar habitación"><Campos h={h} /></Formulario></div>
        </details>
      ))}
      <section className="tarjeta">
        <h2 className="subtitulo" style={{ fontSize: 22, marginBottom: 12 }}>Nueva habitación</h2>
        <Formulario accion={guardarHabitacion} boton="Crear habitación"><Campos /></Formulario>
      </section>
    </>
  )
}
