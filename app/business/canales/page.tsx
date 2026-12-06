import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import Copiar from '@/components/Copiar'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { CANALES } from '@/lib/canales'
import { agregarCanal, quitarCanal, sincronizarAhora } from '../acciones'

type Canal = { id: string; room_id: string; name: string; ical_url: string; last_sync_at: string | null; last_error: string | null; event_count: number }

const DONDE: [string, string][] = [
  ['Booking.com', 'Extranet → Tarifas y disponibilidad → Sincronizar calendarios. Ahí importás el enlace de RentalMundo y copiás el de Booking.'],
  ['Airbnb', 'Calendario → Disponibilidad → Conectar calendarios. "Importar calendario" pega el de RentalMundo; "Exportar calendario" te da el de Airbnb.'],
  ['Expedia / Vrbo', 'Calendario → Sincronización de calendarios (iCal): importás el de RentalMundo y exportás el suyo.'],
  ['Otros', 'Cualquier sitio que acepte "iCal" o "sincronizar calendario" funciona igual: un enlace para cada lado.'],
]

const hace = (iso: string) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  return min < 1 ? 'recién' : min < 60 ? `hace ${min} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`
}

export default async function Canales() {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('canales')) {
    const p = planQueIncluye(await getPlanes(sb), 'canales')
    return (<><header><h1>Booking, Airbnb y otros</h1></header><Bloqueado funcion="La conexión con Booking, Airbnb y otros canales" plan={p?.name} detalle="Un solo calendario para todo: lo que se reserva en Booking o Airbnb se bloquea en RentalMundo, y lo que reservás en RentalMundo se bloquea en los demás. Sin vender dos veces la misma habitación." /></>)
  }
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || 'https://anda-g1eh.vercel.app'
  const [{ data: unidades }, { data: feeds }, { data: canales }] = await Promise.all([
    sb.from('rooms').select('id, name, type_name').eq('establishment_id', est.id).order('type_name').order('name'),
    sb.from('room_feeds').select('room_id, token, rooms!inner(establishment_id)').eq('rooms.establishment_id', est.id),
    sb.from('channels').select('id, room_id, name, ical_url, last_sync_at, last_error, event_count, rooms!inner(establishment_id)').eq('rooms.establishment_id', est.id).order('created_at'),
  ])
  const token = new Map((feeds ?? []).map((f) => [f.room_id, f.token]))
  const lista = (canales ?? []) as unknown as Canal[]

  return (
    <>
      <header><div><h1>Booking, Airbnb y otros</h1><p style={{ margin: '.4em 0 0' }}>Un solo calendario para todos tus canales, para no vender dos veces la misma habitación.</p></div></header>

      <section className="tarjeta" style={{ display: 'grid', gap: 10 }}>
        <h2 className="subtitulo" style={{ fontSize: 20 }}>Cómo funciona</h2>
        <p style={{ margin: 0 }}>Cada canal se conecta con dos enlaces de calendario (iCal), uno para cada lado: <b>el de RentalMundo</b> lo pegás en Booking o Airbnb para que bloqueen lo que se reserva acá, y <b>el del canal</b> lo pegás acá para que RentalMundo bloquee lo que se reserva allá.</p>
        <p className="chica" style={{ margin: 0 }}>Se sincroniza solo una vez por día y cuando tocás "Sincronizar ahora". Los canales leen el calendario de RentalMundo cada pocas horas. Pasan las fechas ocupadas, no los precios ni los datos del huésped: Booking y Airbnb no abren su conexión completa a plataformas nuevas.</p>
        <details><summary className="chica" style={{ fontWeight: 600 }}>Dónde está el calendario en cada canal</summary>
          <ul className="chica">{DONDE.map(([c, t]) => <li key={c}><b>{c}:</b> {t}</li>)}</ul>
        </details>
      </section>

      {(unidades ?? []).length === 0 ? <p className="aviso info">Primero cargá tus habitaciones.</p> : (
        <>
          {lista.length > 0 && <Formulario accion={sincronizarAhora} boton="Sincronizar todo ahora" claseBoton="oscuro" className="rapido"><input type="hidden" name="id" value="" /></Formulario>}
          {(unidades ?? []).map((u) => {
            const deEsta = lista.filter((c) => c.room_id === u.id)
            const enlace = `${sitio}/api/ical/${token.get(u.id)}.ics`
            return (
              <details key={u.id} className="caja" open={deEsta.some((c) => c.last_error) || undefined}>
                <summary><span>{u.name}{u.name !== u.type_name ? ` · ${u.type_name}` : ''}</span><span>{deEsta.length ? deEsta.map((c) => c.name).join(', ') : 'Sin canales'}</span></summary>
                <div style={{ display: 'grid', gap: 14 }}>
                  <div>
                    <p style={{ margin: '0 0 6px', fontWeight: 700 }}>1. Calendario de RentalMundo (pegalo en Booking, Airbnb, etc.)</p>
                    {token.get(u.id) ? <Copiar texto={enlace} /> : <p className="aviso error">Esta unidad no tiene enlace. Guardala de nuevo desde Habitaciones.</p>}
                  </div>
                  {deEsta.map((c) => (
                    <div key={c.id} style={{ display: 'grid', gap: 6, padding: 12, borderRadius: 12, background: 'var(--gris)' }}>
                      <p style={{ margin: 0 }}><b>{c.name}</b> · {c.last_sync_at ? `sincronizado ${hace(c.last_sync_at)}` : 'sin sincronizar'} · {c.event_count} {c.event_count === 1 ? 'fecha ocupada' : 'fechas ocupadas'}</p>
                      {c.last_error && <p className="aviso error" style={{ margin: 0 }}>{c.last_error}</p>}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Formulario accion={sincronizarAhora} boton="Sincronizar ahora" claseBoton="chico linea" className="rapido"><input type="hidden" name="id" value={c.id} /></Formulario>
                        <Formulario accion={quitarCanal} boton="Desconectar" claseBoton="chico linea" className="rapido" confirmar={`¿Desconectar ${c.name} de ${u.name}?`}><input type="hidden" name="id" value={c.id} /></Formulario>
                      </div>
                    </div>
                  ))}
                  <div>
                    <p style={{ margin: '0 0 6px', fontWeight: 700 }}>2. Calendario del canal (pegalo acá)</p>
                    <Formulario accion={agregarCanal} boton="Conectar canal">
                      <input type="hidden" name="room_id" value={u.id} />
                      <div className="fila">
                        <label>Canal<select name="canal" required defaultValue="">{[<option key="" value="" disabled>Elegí</option>, ...CANALES.map((c) => <option key={c}>{c}</option>)]}</select></label>
                        <label>Enlace de exportación (iCal)<input name="ical_url" type="url" required maxLength={1000} placeholder="https://…ics" /></label>
                      </div>
                    </Formulario>
                  </div>
                </div>
              </details>
            )
          })}
        </>
      )}
    </>
  )
}
