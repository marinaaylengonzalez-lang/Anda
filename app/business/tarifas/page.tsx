import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { plata, fecha, hoyAR } from '@/lib/formato'
import { borrarTarifaOPromo, borrarTemporada, guardarDescuentoAnda, guardarPlanTarifa, guardarPromo, guardarTemporada } from '../acciones'

type Plan = { id: string; name: string; type_ids: string[]; adjust_pct: number; breakfast: boolean; refundable: boolean; free_cancel_days: number | null; min_nights: number; active: boolean }
type Promo = { id: string; kind: string; name: string; pct: number; param: number | null; starts_on: string | null; ends_on: string | null; active: boolean }
type Tipo = { type_id: string; type_name: string }

const TIPOS_PROMO: Record<string, { n: string; param: string }> = {
  estadia_larga: { n: 'Estadía larga', param: 'Desde cuántas noches' },
  anticipada: { n: 'Reserva anticipada', param: 'Reservando con cuántos días o más de anticipación' },
  ultimo_minuto: { n: 'Último minuto', param: 'Entrando dentro de los próximos … días' },
  oferta: { n: 'Oferta por fechas', param: '—' },
}

function CamposPlan({ p, tipos }: { p?: Plan; tipos: Tipo[] }) {
  return (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="fila">
        <label>Nombre<input name="name" required maxLength={60} defaultValue={p?.name} placeholder="Ej.: No reembolsable, Con desayuno" /></label>
        <label>Ajuste sobre el precio (%)<input name="adjust_pct" type="number" step="0.5" min={-90} max={300} defaultValue={p?.adjust_pct ?? 0} /><span className="ayuda">Negativo es descuento (-10), positivo es recargo (+8).</span></label>
        <label>Estadía mínima (noches)<input name="min_nights" type="number" min={1} max={60} defaultValue={p?.min_nights ?? 1} /></label>
      </div>
      <div className="fila">
        <label>Cancelación<select name="refundable" defaultValue={p?.refundable === false ? 'no' : 'si'}><option value="si">Reembolsable</option><option value="no">No reembolsable</option></select></label>
        <label>Cancelación gratis hasta (días antes)<input name="free_cancel_days" type="number" min={0} max={365} defaultValue={p?.free_cancel_days ?? ''} placeholder="Ej.: 7" /><span className="ayuda">Solo si es reembolsable.</span></label>
        <label>Desayuno<select name="breakfast" defaultValue={p?.breakfast ? 'si' : 'no'}><option value="no">No incluido</option><option value="si">Incluido</option></select></label>
      </div>
      {tipos.length > 1 && (
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="chica" style={{ marginBottom: 6 }}>Vale para (si no marcás ninguna, vale para todas)</legend>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{tipos.map((t) => <label key={t.type_id} className="check"><input type="checkbox" name="type_ids" value={t.type_id} defaultChecked={p?.type_ids.includes(t.type_id)} /> {t.type_name}</label>)}</div>
        </fieldset>
      )}
      <label style={{ maxWidth: 260 }}>Estado<select name="active" defaultValue={p?.active === false ? 'no' : 'si'}><option value="si">Activa</option><option value="no">Pausada</option></select></label>
    </>
  )
}

function CamposPromo({ p }: { p?: Promo }) {
  return (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="fila">
        <label>Tipo<select name="kind" defaultValue={p?.kind ?? 'estadia_larga'}>{Object.entries(TIPOS_PROMO).map(([k, v]) => <option key={k} value={k}>{v.n}</option>)}</select></label>
        <label>Nombre que ve el viajero<input name="name" required maxLength={60} defaultValue={p?.name} placeholder="Ej.: 7 noches o más" /></label>
        <label>Descuento (%)<input name="pct" type="number" required min={1} max={90} step="0.5" defaultValue={p?.pct ?? ''} /></label>
      </div>
      <div className="fila">
        <label>Noches o días<input name="param" type="number" min={0} max={365} defaultValue={p?.param ?? ''} /><span className="ayuda">Estadía larga: desde cuántas noches. Anticipada: días o más antes. Último minuto: días o menos antes. Oferta: no hace falta.</span></label>
        <label>Para entradas desde<input name="starts_on" type="date" defaultValue={p?.starts_on ?? ''} /></label>
        <label>Hasta<input name="ends_on" type="date" defaultValue={p?.ends_on ?? ''} /></label>
      </div>
      <label style={{ maxWidth: 260 }}>Estado<select name="active" defaultValue={p?.active === false ? 'no' : 'si'}><option value="si">Activa</option><option value="no">Pausada</option></select></label>
    </>
  )
}

export default async function Tarifas() {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  const ars = plata(est.moneda) // precios en la moneda del alojamiento (pesos o reales)
  if (!tiene('tarifas')) {
    const p = planQueIncluye(await getPlanes(sb), 'tarifas')
    return (<><header><h1>Tarifas y promociones</h1></header><Bloqueado funcion="Tarifas, temporadas y promociones" plan={p?.name} detalle="Armá tarifas como en Booking (no reembolsable, con desayuno), precios de temporada, descuentos por estadía larga o reserva anticipada, y el descuento RentalMundo que te hace aparecer primero." /></>)
  }
  const hoy = hoyAR()
  const [{ data: e }, { data: planes }, { data: promos }, { data: rooms }, { data: temporadas }, { data: cupo }] = await Promise.all([
    sb.from('establishments').select('member_discount_pct, member_discount_quota').eq('id', est.id).single(),
    sb.from('rate_plans').select('*').eq('establishment_id', est.id).order('created_at'),
    sb.from('promotions').select('*').eq('establishment_id', est.id).order('created_at'),
    sb.from('rooms').select('id, type_id, type_name').eq('establishment_id', est.id).order('type_name'),
    sb.from('room_rates').select('name, starts_on, ends_on, price_ars, rooms!inner(type_id, type_name, establishment_id)').eq('rooms.establishment_id', est.id).gte('ends_on', hoy).order('starts_on'),
    sb.rpc('descuento_socio', { p_est: est.id }),
  ])
  const tipos = [...new Map((rooms ?? []).map((r) => [r.type_id, { type_id: r.type_id, type_name: r.type_name }])).values()]
  const nombreTipo = (id: string) => tipos.find((t) => t.type_id === id)?.type_name ?? ''
  // Una temporada se carga en todas las unidades del tipo: se muestra una vez por tipo y fechas
  const temps = [...new Map((temporadas ?? []).map((t) => {
    const r = t.rooms as unknown as { type_id: string; type_name: string }
    return [`${r.type_id}|${t.starts_on}|${t.ends_on}`, { ...t, type_id: r.type_id, type_name: r.type_name }]
  })).values()]
  const pct = Number(e?.member_discount_pct ?? 0)

  return (
    <>
      <header><div><h1>Tarifas y promociones</h1><p style={{ margin: '.4em 0 0' }}>El precio base sale de cada habitación. Acá sumás temporadas, tarifas alternativas y descuentos. El total se calcula solo en tu ficha y en el gestor.</p></div></header>

      <section className="tarjeta" style={{ display: 'grid', gap: 12, borderLeft: '6px solid var(--ambar)' }} aria-labelledby="t-socio">
        <h2 id="t-socio" className="subtitulo" style={{ fontSize: 22 }}>Descuento RentalMundo · más visibilidad</h2>
        <p style={{ margin: 0 }}>Ofrecé un descuento exclusivo a viajeros con cuenta RentalMundo. Los alojamientos que lo ofrecen <b>aparecen antes en el buscador</b>, llevan el sello de descuento en su tarjeta y entran en las campañas de RentalMundo. Vos elegís el porcentaje y cuántas reservas por mes lo usan.</p>
        <p className="chica" style={{ margin: 0 }}>{pct > 0 ? (Number(cupo) > 0 ? `Activo: ${pct}% para viajeros RentalMundo.` : 'Este mes ya se usó todo el cupo: vuelve el 1.° del mes que viene.') : 'Todavía no ofrecés descuento RentalMundo.'}</p>
        <Formulario accion={guardarDescuentoAnda} boton="Guardar descuento RentalMundo">
          <div className="fila">
            <label>Descuento para viajeros con cuenta (%)<input name="member_discount_pct" type="number" min={0} max={50} step="0.5" defaultValue={pct} /><span className="ayuda">Recomendado: 5 % a 15 %. 0 lo desactiva.</span></label>
            <label>Cupo de reservas por mes<input name="member_discount_quota" type="number" min={1} max={1000} defaultValue={e?.member_discount_quota ?? ''} placeholder="Sin límite" /><span className="ayuda">Cuando se completa, el descuento se pausa hasta el mes siguiente.</span></label>
          </div>
        </Formulario>
      </section>

      <section className="tarjeta" style={{ display: 'grid', gap: 12 }} aria-labelledby="t-temp" id="precios-por-fecha">
        <h2 id="t-temp" className="subtitulo" style={{ fontSize: 22 }}>Precios por fecha</h2>
        <p style={{ margin: 0 }}>Cobrá distinto en temporada alta, fines de semana largos, fiestas o eventos. Elegí un precio fijo por noche o un aumento sobre tu precio base. El total se calcula solo en tu ficha y el viajero lo ve antes de reservar.</p>
        {temps.length > 0 && <div className="tabla"><table><thead><tr><th>Nombre</th><th>Habitación</th><th>Fechas</th><th className="num">Por noche</th><th /></tr></thead><tbody>
          {temps.map((t) => <tr key={`${t.type_id}${t.starts_on}${t.ends_on}`}><td>{t.name}</td><td>{t.type_name}</td><td>{fecha(t.starts_on)} al {fecha(t.ends_on)}</td><td className="num">{ars(t.price_ars)}</td>
            <td><Formulario accion={borrarTemporada} boton="Borrar" claseBoton="chico linea" className="rapido" confirmar="¿Borrar este precio especial?"><input type="hidden" name="type_id" value={t.type_id} /><input type="hidden" name="starts_on" value={t.starts_on} /><input type="hidden" name="ends_on" value={t.ends_on} /></Formulario></td></tr>)}
        </tbody></table></div>}
        {tipos.length === 0 ? <p className="aviso info">Primero cargá tus habitaciones.</p> : (
          <Formulario accion={guardarTemporada} boton="Agregar precio especial">
            <div className="fila">
              <label>Nombre<input name="name" required maxLength={60} list="nombres-fecha" placeholder="Ej.: Fin de semana largo" /></label>
              <label>Habitación<select name="type_id" required defaultValue="todas"><option value="todas">Todas las habitaciones</option>{tipos.map((t) => <option key={t.type_id} value={t.type_id}>{t.type_name}</option>)}</select></label>
            </div>
            <datalist id="nombres-fecha">{['Temporada alta', 'Fin de semana largo', 'Vacaciones de invierno', 'Semana Santa', 'Carnaval', 'Navidad y Año Nuevo', 'Evento especial'].map((n) => <option key={n} value={n} />)}</datalist>
            <div className="fila">
              <label>Desde<input name="starts_on" type="date" required min={hoy} /></label>
              <label>Hasta (día de salida)<input name="ends_on" type="date" required min={hoy} /></label>
            </div>
            <fieldset className="segmentos">
              <legend>Cómo cambia el precio</legend>
              <label><input type="radio" name="modo" value="pct" defaultChecked /><span>Aumento %</span></label>
              <label><input type="radio" name="modo" value="fijo" /><span>Precio fijo</span></label>
            </fieldset>
            <div className="fila">
              <label>Aumento sobre el precio base (%)<input name="pct" type="number" min={-90} max={300} step={1} placeholder="Ej.: 30" /><span className="ayuda">Para bajar el precio, poné un número negativo.</span></label>
              <label>O precio fijo por noche ({est.moneda === 'BRL' ? 'R$' : '$'})<input name="price_ars" type="number" min={0} step={100} placeholder="Ej.: 95000" /></label>
            </div>
          </Formulario>
        )}
      </section>

      <section className="tarjeta" style={{ display: 'grid', gap: 12 }} aria-labelledby="t-planes">
        <h2 id="t-planes" className="subtitulo" style={{ fontSize: 22 }}>Tarifas alternativas</h2>
        <p style={{ margin: 0 }}>Como en Booking: además de la tarifa estándar, el viajero puede elegir otras. Ej.: <b>No reembolsable</b> con -10 %, <b>Con desayuno</b> con +8 %, o una tarifa flexible con cancelación gratis hasta 7 días antes.</p>
        {(planes ?? []).map((p: Plan) => (
          <details key={p.id} className="caja">
            <summary><span>{p.name}{!p.active && ' · pausada'}</span><span>{Number(p.adjust_pct) > 0 ? '+' : ''}{Number(p.adjust_pct)}%{p.type_ids.length ? ` · ${p.type_ids.map(nombreTipo).join(', ')}` : ''}</span></summary>
            <div style={{ display: 'grid', gap: 10 }}>
              <Formulario accion={guardarPlanTarifa} boton="Guardar tarifa"><CamposPlan p={p} tipos={tipos} /></Formulario>
              <Formulario accion={borrarTarifaOPromo} boton="Borrar tarifa" claseBoton="chico linea" className="rapido" confirmar="¿Borrar esta tarifa? Las reservas hechas con ella no cambian."><input type="hidden" name="id" value={p.id} /><input type="hidden" name="tabla" value="rate_plans" /></Formulario>
            </div>
          </details>
        ))}
        <details className="caja"><summary><span>Nueva tarifa</span><span>+</span></summary>
          <div><Formulario accion={guardarPlanTarifa} boton="Crear tarifa"><CamposPlan tipos={tipos} /></Formulario></div>
        </details>
      </section>

      <section className="tarjeta" style={{ display: 'grid', gap: 12 }} aria-labelledby="t-promos">
        <h2 id="t-promos" className="subtitulo" style={{ fontSize: 22 }}>Promociones</h2>
        <p style={{ margin: 0 }}>Se aplican solas cuando la reserva cumple la condición. Si corresponden varias, se usa la de mayor descuento (no se suman). El descuento RentalMundo sí se suma.</p>
        {(promos ?? []).map((p: Promo) => (
          <details key={p.id} className="caja">
            <summary><span>{p.name}{!p.active && ' · pausada'}</span><span>{TIPOS_PROMO[p.kind]?.n} · {Number(p.pct)}%</span></summary>
            <div style={{ display: 'grid', gap: 10 }}>
              <Formulario accion={guardarPromo} boton="Guardar promoción"><CamposPromo p={p} /></Formulario>
              <Formulario accion={borrarTarifaOPromo} boton="Borrar promoción" claseBoton="chico linea" className="rapido" confirmar="¿Borrar esta promoción?"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="tabla" value="promotions" /></Formulario>
            </div>
          </details>
        ))}
        <details className="caja"><summary><span>Nueva promoción</span><span>+</span></summary>
          <div><Formulario accion={guardarPromo} boton="Crear promoción"><CamposPromo /></Formulario></div>
        </details>
      </section>
    </>
  )
}
