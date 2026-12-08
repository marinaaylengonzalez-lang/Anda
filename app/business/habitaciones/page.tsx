import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { plata } from '@/lib/formato'
import { textoPrecio, type ModoPrecio } from '@/lib/reservas'
import { duplicarTipo, guardarTipo } from '../acciones'

type Unidad = {
  id: string; name: string; type_id: string; type_name: string; capacity: number; beds: string | null; description: string | null
  base_price_ars: number | null; active: boolean; price_mode: ModoPrecio; included_guests: number | null; extra_person_ars: number | null
  size_m2: number | null; room_amenities: string[]; min_nights: number
}
type Tipo = Unidad & { unidades: Unidad[] }

// Servicios por habitación, como los que piden Booking y Airbnb
const SERVICIOS_HAB = ['Baño privado', 'Aire acondicionado', 'Calefacción', 'Ventilador', 'Wi-Fi', 'TV', 'Cocina', 'Heladera', 'Microondas', 'Pava eléctrica',
  'Vajilla', 'Ropa de cama', 'Toallas', 'Secador de pelo', 'Caja fuerte', 'Escritorio', 'Parrilla privada', 'Balcón o terraza', 'Cochera', 'Vista al jardín', 'Vista a la pileta', 'Lavarropas']

function Campos({ t, moneda }: { t?: Tipo; moneda: string }) {
  const servicios = [...new Set([...SERVICIOS_HAB, ...(t?.room_amenities ?? [])])]
  return (
    <>
      {t && <input type="hidden" name="type_id" value={t.type_id} />}
      <div className="fila">
        <label>Tipo de habitación<input name="type_name" required maxLength={80} defaultValue={t?.type_name} placeholder="Ej.: Cabaña familiar, Doble superior" /></label>
        <label>Capacidad máxima (personas)<input name="capacity" type="number" required min={1} max={30} defaultValue={t?.capacity ?? 2} /></label>
        <label>Tamaño (m²)<input name="size_m2" type="number" min={5} max={2000} defaultValue={t?.size_m2 ?? ''} /></label>
      </div>
      <label style={{ maxWidth: 320 }}>Cantidad de habitaciones de este tipo<input name="cantidad" type="number" required min={1} max={60} defaultValue={t?.unidades.length ?? 1} />
        <span className="ayuda">Cada una se reserva por separado y tiene su fila en el calendario.</span></label>
      <details>
        <summary className="chica" style={{ fontWeight: 600 }}>Ponerle nombre o número a cada una (opcional)</summary>
        <label>Nombres, uno por línea<textarea name="unidades" rows={3} maxLength={2000} defaultValue={t ? t.unidades.map((u) => u.name).join('\n') : ''} placeholder={'Ej.:\nCabaña 8\nCabaña 9'} style={{ minHeight: 90 }} />
          <span className="ayuda">Si dejás menos nombres que la cantidad, completamos con el nombre del tipo y un número. Si bajás la cantidad, se quitan las últimas de la lista; las que tienen reservas no se pueden quitar.</span></label>
      </details>
      <label>Camas<input name="beds" maxLength={120} defaultValue={t?.beds ?? ''} placeholder="Ej.: 1 matrimonial y 2 individuales" /></label>
      <label>Descripción<textarea name="description" maxLength={1500} defaultValue={t?.description ?? ''} style={{ minHeight: 80 }} /></label>

      <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 10 }}>
        <legend style={{ fontWeight: 700, marginBottom: 6 }}>Precio</legend>
        <label>Cómo cobrás<select name="price_mode" defaultValue={t?.price_mode ?? 'habitacion'}>
          <option value="habitacion">Por habitación: mismo precio sin importar cuántos sean</option>
          <option value="persona">Por persona: el precio se multiplica por la cantidad de huéspedes</option>
          <option value="base_extra">Precio base hasta cierta cantidad de personas, más un adicional por persona</option>
        </select></label>
        <div className="fila">
          <label>Precio por noche ({moneda === 'BRL' ? 'en reales, R$' : 'en pesos, $'})<input name="base_price_ars" type="number" min={0} step={100} defaultValue={t?.base_price_ars ?? ''} /><span className="ayuda">Por habitación, por persona o el precio base, según lo que elegiste.</span></label>
          <label>Precio base para<input name="included_guests" type="number" min={1} max={30} defaultValue={t?.included_guests ?? ''} placeholder="Ej.: 2" /><span className="ayuda">Personas. Solo para precio base + adicional.</span></label>
          <label>Por persona adicional ({moneda === 'BRL' ? 'R$' : '$'})<input name="extra_person_ars" type="number" min={0} step={100} defaultValue={t?.extra_person_ars ?? ''} /><span className="ayuda">Solo para precio base + adicional.</span></label>
        </div>
        <label style={{ maxWidth: 260 }}>Estadía mínima (noches)<input name="min_nights" type="number" min={1} max={60} defaultValue={t?.min_nights ?? 1} /></label>
        <p className="ayuda" style={{ margin: 0 }}>Ejemplo: $70.000 para 2 personas y $5.000 por cada persona más. Las tarifas de temporada reemplazan el precio por noche y el adicional se suma igual. Si en tu ficha marcaste una edad para niños sin cargo, no se cobran.</p>
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 700, marginBottom: 6 }}>En la habitación</legend>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 8 }}>
          {servicios.map((s) => <label key={s} className="check"><input type="checkbox" name="room_amenities" value={s} defaultChecked={t?.room_amenities?.includes(s)} /> {s}</label>)}
        </div>
      </fieldset>
      <label>Estado<select name="active" defaultValue={t?.active === false ? 'no' : 'si'}><option value="si">Activo (se puede reservar)</option><option value="no">Pausado</option></select></label>
    </>
  )
}

export default async function Habitaciones() {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  const ars = plata(est.moneda) // precios en la moneda del alojamiento (pesos o reales)
  if (!tiene('reservas')) {
    const plan = planQueIncluye(await getPlanes(sb), 'reservas')
    return (<><header><h1>Habitaciones</h1></header><Bloqueado funcion="La gestión de habitaciones" plan={plan?.name} detalle="Cargá cada tipo de habitación o cabaña con sus unidades, capacidad y precio. Son la base del calendario y de las reservas online." /></>)
  }
  const { data } = await sb.from('rooms')
    .select('id, name, type_id, type_name, capacity, beds, description, base_price_ars, active, price_mode, included_guests, extra_person_ars, size_m2, room_amenities, min_nights')
    .eq('establishment_id', est.id).order('type_name').order('name')
  const tipos = new Map<string, Tipo>()
  for (const u of (data ?? []) as Unidad[]) {
    const t = tipos.get(u.type_id)
    if (t) t.unidades.push(u)
    else tipos.set(u.type_id, { ...u, unidades: [u] })
  }
  const lista = [...tipos.values()]
  const total = data?.length ?? 0

  return (
    <>
      <header><div><h1>Habitaciones</h1><p style={{ margin: '.4em 0 0' }}>{lista.length} {lista.length === 1 ? 'tipo' : 'tipos'} · {total} {total === 1 ? 'unidad' : 'unidades'}. Los precios son los que ve el viajero y los que usa el gestor de reservas para calcular el total.</p></div></header>
      {lista.length === 0 && <p className="aviso info">Todavía no cargaste habitaciones. Creá el primer tipo (por ejemplo "Cabaña para 4") con sus unidades: con eso ya podés recibir reservas.</p>}
      {lista.map((t) => (
        <details key={t.type_id} className="caja">
          <summary>
            <span>{t.type_name} · {t.unidades.length} {t.unidades.length === 1 ? 'unidad' : 'unidades'} · hasta {t.capacity} personas</span>
            <span>{t.active ? textoPrecio({ price: t.base_price_ars, modo: t.price_mode, incluidas: t.included_guests ?? t.capacity, extra: t.extra_person_ars }, ars) : 'Pausado'}</span>
          </summary>
          <div style={{ display: 'grid', gap: 12 }}>
            <Formulario accion={guardarTipo} boton="Guardar tipo de habitación"><Campos t={t} moneda={est.moneda} /></Formulario>
            <Formulario accion={duplicarTipo} boton="Duplicar como tipo nuevo" claseBoton="chico linea" className="rapido"><input type="hidden" name="type_id" value={t.type_id} /></Formulario>
          </div>
        </details>
      ))}
      <section className="tarjeta">
        <h2 className="subtitulo" style={{ fontSize: 22, marginBottom: 12 }}>Nuevo tipo de habitación</h2>
        <Formulario accion={guardarTipo} boton="Crear tipo de habitación"><Campos moneda={est.moneda} /></Formulario>
      </section>
    </>
  )
}
