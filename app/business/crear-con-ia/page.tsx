import Link from 'next/link'
import { redirect } from 'next/navigation'
import AsistenteVoz from '@/components/AsistenteVoz'
import Formulario from '@/components/Formulario'
import MapaUbicacion from '@/components/MapaUbicacion'
import PaisProvincia from '@/components/PaisProvincia'
import { contextoNegocio } from '@/lib/negocio'
import { idioma } from '@/lib/idioma'
import { getProvincias, getTipos, SERVICIOS } from '@/lib/datos'
import { CANCELACION } from '@/lib/idioma-textos'
import { progreso, vacio, type Datos, type EstadoDato } from '@/lib/asistente'
import { guardarDesdeIA } from '../acciones'

export const metadata = { title: 'Creá tu alojamiento hablando' }

type Msj = { role: string; content: string | null; tool_calls?: unknown[] }

/** Marca al lado de cada campo: lo que redactó la IA o lo que falta, para revisarlo antes de guardar. */
function Marca({ e, valor }: { e?: EstadoDato; valor: unknown }) {
  const vacio = valor == null || valor === '' || (Array.isArray(valor) && !valor.length)
  if (e === 'verificar') return <span className="marca-ia">Revisalo</span>
  if (e === 'no_dado') return <span className="marca-ia">No lo dijiste</span>
  if (vacio) return <span className="marca-ia falta">Falta</span>
  return null
}

export default async function CrearConIA({ searchParams }: { searchParams: Promise<{ revisar?: string }> }) {
  const [{ sb, user, est, rol, tiene }, l, { revisar }] = await Promise.all([contextoNegocio(), idioma(), searchParams])
  // Con alojamiento ya creado, la ayuda es el asistente flotante del panel; esta pantalla queda para el alta nueva
  if (est?.id) redirect('/business')

  let q = sb.from('asistente_sesiones').select('id, mensajes, datos').eq('user_id', user.id).eq('estado', 'abierta')
  q = est ? q.eq('establishment_id', est.id) : q.is('establishment_id', null)
  const { data: sesion } = await q.order('updated_at', { ascending: false }).limit(1).maybeSingle()
  const d: Datos = { ...vacio(), ...((sesion?.datos as Datos) ?? {}) }

  if (revisar !== '1') {
    const mensajes = ((sesion?.mensajes as Msj[]) ?? [])
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content && !m.tool_calls)
      .slice(-30).map((m) => ({ de: m.role === 'user' ? 'yo' as const : 'ia' as const, texto: String(m.content) }))
    // el primer saludo automático no se muestra como si lo hubiera dicho el dueño
    if (mensajes[0]?.de === 'yo' && /^(Hola, quiero cargar|Olá, quero cadastrar)/.test(mensajes[0].texto)) mensajes.shift()
    return (
      <>
        {!est && <p style={{ margin: 0 }}><Link href="/business">← Volver al alta con formulario</Link></p>}
        <AsistenteVoz lang={l === 'pt' || est?.moneda === 'BRL' ? 'pt-BR' : 'es-AR'} inicial={{ mensajes, ...progreso(d) }} />
      </>
    )
  }

  // Vista previa: lo que dijo el dueño, encima de lo que ya estaba cargado. Todo editable.
  const [{ data: e }, { data: salas }, provincias, tipos] = await Promise.all([
    est ? sb.from('establishments').select('*').eq('id', est.id).single() : Promise.resolve({ data: null }),
    est ? sb.from('rooms').select('type_name').eq('establishment_id', est.id) : Promise.resolve({ data: [] }),
    getProvincias(sb), getTipos(sb),
  ])
  const v = { ...(e ?? {}), ...d.valores } as Record<string, unknown>
  const s = (k: string) => (v[k] == null ? '' : String(v[k]))
  const es = d.estados
  const amenities = (v.amenities as string[] | undefined) ?? []
  const servicios = [...new Set([...SERVICIOS, ...amenities])]
  const yaCargadas = new Set((salas ?? []).map((r) => r.type_name as string))
  const habitaciones = [...d.habitaciones.filter((h) => !yaCargadas.has(h.type_name)), null] // una fila vacía para sumar otra
  const moneda = est?.moneda === 'BRL' ? 'R$' : '$'

  return (
    <>
      <header>
        <div><h1>Revisá tu ficha</h1><p style={{ margin: '.4em 0 0' }}>Corregí lo que haga falta. Lo marcado con «Revisalo» lo redactó el asistente con lo que le contaste.</p></div>
        <Link className="btn linea chico" href="/business/crear-con-ia">Volver a la conversación</Link>
      </header>

      <Formulario accion={guardarDesdeIA} boton="Guardar" className="form tarjeta"
        botones={[{ texto: 'Guardar borrador', valor: 'borrador', clase: 'linea' }, { texto: 'Publicar alojamiento', valor: 'publicar', clase: 'ambar' }]}>
        <input type="hidden" name="sesion" value={sesion?.id ?? ''} />
        <input type="hidden" name="cover_url" value={s('cover_url')} />
        {e?.foreign_vat_refund && <input type="hidden" name="foreign_vat_refund" value="si" />}

        <h2 className="subtitulo" style={{ fontSize: 22 }}>Datos principales</h2>
        <label>Nombre<Marca e={es.name} valor={v.name} /><input name="name" required minLength={2} maxLength={120} defaultValue={s('name')} /></label>
        <div className="fila">
          <label>Tipo<Marca e={es.type_code} valor={v.type_code} /><select name="type_code" required defaultValue={s('type_code')}><option value="">Elegí</option>{tipos.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</select></label>
          <label>Ciudad o localidad<Marca e={es.city} valor={v.city} /><input name="city" required maxLength={80} defaultValue={s('city')} /></label>
        </div>
        <PaisProvincia provincias={provincias} name="province_id" defaultValue={(v.province_id as number) ?? null} required />
        <div className="fila">
          <label>Dirección<Marca e={es.address} valor={v.address} /><input name="address" maxLength={160} defaultValue={s('address')} /></label>
          <label>Código postal<input name="postal_code" maxLength={8} pattern="[A-Za-z0-9]{4,8}" defaultValue={s('postal_code')} /></label>
        </div>
        <p className="chica" style={{ margin: 0 }}>Marcá en el mapa dónde está tu alojamiento (el asistente no ubica direcciones por su cuenta).</p>
        <MapaUbicacion lat={(e?.lat as number) ?? null} lng={(e?.lng as number) ?? null} />
        <label>Descripción<Marca e={es.description} valor={v.description} /><textarea name="description" maxLength={5000} rows={7} defaultValue={s('description')} /><span className="ayuda">Mínimo 40 caracteres para publicar. Revisá que todo lo que dice sea cierto.</span></label>

        <h2 className="subtitulo" style={{ fontSize: 22, marginTop: 8 }}>Servicios<Marca e={es.amenities} valor={amenities} /></h2>
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))', gap: 8 }}>
          <legend className="sr">Servicios del alojamiento</legend>
          {servicios.map((x) => <label key={x} className="check"><input type="checkbox" name="amenities" value={x} defaultChecked={amenities.includes(x)} /> {x}</label>)}
        </fieldset>

        <h2 className="subtitulo" style={{ fontSize: 22, marginTop: 8 }}>Habitaciones o unidades</h2>
        {yaCargadas.size > 0 && <p className="chica" style={{ margin: 0 }}>Ya tenés cargadas: {[...yaCargadas].join(', ')}. Esas no se tocan; se suman solo las nuevas.</p>}
        {!tiene('reservas') && est && <p className="aviso info">Las habitaciones se guardan desde el plan Reservá. El resto de la ficha se guarda igual.</p>}
        {habitaciones.map((h, i) => (
          <fieldset key={i} className="caja" style={{ display: 'grid', gap: 12, padding: 14 }}>
            <legend>{h ? h.type_name : 'Sumar otro tipo (opcional)'}</legend>
            <div className="fila">
              <label>Nombre del tipo<input name="hab_nombre" maxLength={80} defaultValue={h?.type_name ?? ''} placeholder="Ej.: Cabaña para 4" /></label>
              <label>Cuántas iguales<input name="hab_cantidad" type="number" min={1} max={60} defaultValue={h?.cantidad ?? 1} /></label>
              <label>Personas por unidad{h && <Marca valor={h.capacity} />}<input name="hab_capacidad" type="number" min={1} max={30} defaultValue={h?.capacity ?? ''} /></label>
            </div>
            <div className="fila">
              <label>Camas<input name="hab_camas" maxLength={120} defaultValue={h?.beds ?? ''} placeholder="1 matrimonial y 2 simples" /></label>
              <label>Precio por noche ({moneda}){h && <Marca valor={h.base_price_ars} />}<input name="hab_precio" type="number" min={0} step={100} defaultValue={h?.base_price_ars ?? ''} /></label>
              <label>Noches mínimas<input name="hab_minimo" type="number" min={1} max={60} defaultValue={h?.min_nights ?? 1} /></label>
              <label>Tamaño (m²)<input name="hab_m2" type="number" min={5} max={2000} defaultValue={h?.size_m2 ?? ''} /></label>
            </div>
            <label>Detalle (baños, vista, equipamiento)<textarea name="hab_descripcion" maxLength={1500} rows={2} defaultValue={h?.description ?? ''} /></label>
          </fieldset>
        ))}

        <h2 className="subtitulo" style={{ fontSize: 22, marginTop: 8 }}>Horarios y políticas</h2>
        <div className="fila">
          <label>Entrada desde<Marca e={es.check_in_time} valor={v.check_in_time} /><input name="check_in_time" type="time" defaultValue={s('check_in_time').slice(0, 5)} /></label>
          <label>Salida hasta<Marca e={es.check_out_time} valor={v.check_out_time} /><input name="check_out_time" type="time" defaultValue={s('check_out_time').slice(0, 5)} /></label>
          <label>Niños sin cargo hasta los<input name="kids_free_under" type="number" min={1} max={17} defaultValue={s('kids_free_under')} /></label>
        </div>
        <label>Política de cancelación<Marca e={es.cancel_policy} valor={v.cancel_policy} /><select name="cancel_policy" defaultValue={s('cancel_policy')}>
          <option value="">Sin elegir</option>
          {(Object.keys(CANCELACION) as (keyof typeof CANCELACION)[]).map((k) => <option key={k} value={k}>{CANCELACION[k].nombre.es}: {CANCELACION[k].es}</option>)}
        </select></label>
        <label>Otras reglas (seña, mascotas, temporadas)<Marca e={es.policies} valor={v.policies} /><textarea name="policies" maxLength={4000} defaultValue={s('policies')} /></label>
        <div className="fila">
          <label>Tus precios<select name="vat_mode" defaultValue={s('vat_mode') || 'incluido'}>
            <option value="incluido">Incluyen IVA</option><option value="mas_iva">No incluyen IVA (se suma 21 %)</option><option value="no_aplica">Sin IVA (monotributo o exento)</option>
          </select></label>
          <label>Limpieza por estadía ({moneda})<input name="cleaning_fee_ars" type="number" min={0} step={100} defaultValue={s('cleaning_fee_ars') || 0} /></label>
        </div>

        <h2 className="subtitulo" style={{ fontSize: 22, marginTop: 8 }}>Contacto</h2>
        <div className="fila">
          <label>WhatsApp<Marca e={es.whatsapp} valor={v.whatsapp} /><input name="whatsapp" type="tel" maxLength={25} defaultValue={s('whatsapp')} placeholder="5493757123456" /></label>
          <label>Teléfono<input name="phone" type="tel" maxLength={25} defaultValue={s('phone')} /></label>
        </div>
        <div className="fila">
          <label>Email<input name="email" type="email" maxLength={160} defaultValue={s('email')} /></label>
          <label>Sitio web<input name="website" type="url" maxLength={200} defaultValue={s('website')} placeholder="https://" /></label>
        </div>
        <p className="chica" style={{ margin: 0 }}>Después de guardar vas a poder subir las fotos{tiene('fotos') || !est ? '' : ' (desde el plan Conectá)'}.</p>
      </Formulario>
    </>
  )
}
