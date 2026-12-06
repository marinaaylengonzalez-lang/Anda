import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { ars } from '@/lib/formato'
import { textoPrecio, type ModoPrecio } from '@/lib/reservas'
import { guardarHabitacion } from '../acciones'

type Hab = { id: string; name: string; capacity: number; beds: string | null; description: string | null; base_price_ars: number | null; active: boolean
  price_mode: ModoPrecio; included_guests: number | null; extra_person_ars: number | null }

function Campos({ h }: { h?: Hab }) {
  return (
    <>
      {h && <input type="hidden" name="id" value={h.id} />}
      <div className="fila">
        <label>Nombre<input name="name" required maxLength={80} defaultValue={h?.name} placeholder="Ej.: Cabaña 1, Doble superior" /></label>
        <label>Capacidad (personas)<input name="capacity" type="number" required min={1} max={30} defaultValue={h?.capacity ?? 2} /></label>
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 10 }}>
        <legend style={{ fontWeight: 700, marginBottom: 6 }}>Precio</legend>
        <label>Cómo cobrás<select name="price_mode" defaultValue={h?.price_mode ?? 'habitacion'}>
          <option value="habitacion">Por habitación: mismo precio sin importar cuántos sean</option>
          <option value="persona">Por persona: el precio se multiplica por la cantidad de huéspedes</option>
          <option value="base_extra">Precio base hasta cierta cantidad de personas, más un adicional por persona</option>
        </select></label>
        <div className="fila">
          <label>Precio por noche (ARS)<input name="base_price_ars" type="number" min={0} step={100} defaultValue={h?.base_price_ars ?? ''} /><span className="ayuda">Por habitación, por persona o el precio base, según lo que elegiste.</span></label>
          <label>Precio base para<input name="included_guests" type="number" min={1} max={30} defaultValue={h?.included_guests ?? ''} placeholder="Ej.: 2" /><span className="ayuda">Personas. Solo para precio base + adicional.</span></label>
          <label>Por persona adicional (ARS)<input name="extra_person_ars" type="number" min={0} step={100} defaultValue={h?.extra_person_ars ?? ''} /><span className="ayuda">Solo para precio base + adicional.</span></label>
        </div>
        <p className="ayuda" style={{ margin: 0 }}>Ejemplo: $70.000 para 2 personas y $5.000 por cada persona más. Las tarifas de temporada reemplazan el precio por noche y el adicional se suma igual. Si en tu ficha marcaste una edad para niños sin cargo, no se cobran.</p>
      </fieldset>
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
  const { data } = await sb.from('rooms').select('id, name, capacity, beds, description, base_price_ars, active, price_mode, included_guests, extra_person_ars').eq('establishment_id', est.id).order('name')
  const habitaciones = (data ?? []) as Hab[]

  return (
    <>
      <header><div><h1>Habitaciones</h1><p style={{ margin: '.4em 0 0' }}>{habitaciones.length} cargadas. Los precios son los que ve el viajero en tu ficha y los que usa el gestor de reservas para calcular el total.</p></div></header>
      {habitaciones.length === 0 && <p className="aviso info">Todavía no cargaste habitaciones. Empezá por la primera: con eso ya podés recibir reservas.</p>}
      {habitaciones.map((h) => (
        <details key={h.id} className="caja">
          <summary><span>{h.name} · hasta {h.capacity} personas</span><span>{h.active ? textoPrecio({ price: h.base_price_ars, modo: h.price_mode, incluidas: h.included_guests ?? h.capacity, extra: h.extra_person_ars }, ars) : 'Pausada'}</span></summary>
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
