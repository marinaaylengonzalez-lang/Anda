import Link from 'next/link'
import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { fecha, hoyAR, sumarDias } from '@/lib/formato'
import { crearBloqueo, borrarBloqueo } from '../acciones'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export default async function Calendario({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('reservas')) {
    const plan = planQueIncluye(await getPlanes(sb), 'reservas')
    return (<><header><h1>Calendario</h1></header><Bloqueado funcion="El calendario de disponibilidad" plan={plan?.name} detalle="Mirá de un vistazo qué habitaciones están libres, quién llega y quién se va, y bloqueá fechas por mantenimiento o uso propio." /></>)
  }
  const { mes: mesParam } = await searchParams
  const hoy = hoyAR()
  const mes = mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam) ? mesParam : hoy.slice(0, 7)
  const [y, m] = mes.split('-').map(Number)
  const inicio = `${mes}-01`
  const fin = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)
  const dias: string[] = []
  for (let d = inicio; d < fin; d = sumarDias(d, 1)) dias.push(d)
  const anterior = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)
  const siguiente = fin.slice(0, 7)

  const { data: habitaciones } = await sb.from('rooms').select('id, name').eq('establishment_id', est.id).eq('active', true).order('name')
  const ids = (habitaciones ?? []).map((h) => h.id)
  const [{ data: reservas }, { data: bloqueos }, { data: externos }] = ids.length ? await Promise.all([
    sb.from('reservations').select('room_id, check_in, check_out, status, code, guests(full_name)').eq('establishment_id', est.id).lt('check_in', fin).gt('check_out', inicio).neq('status', 'cancelada'),
    sb.from('availability_blocks').select('id, room_id, starts_on, ends_on, reason').in('room_id', ids).lt('starts_on', fin).gt('ends_on', inicio).order('starts_on'),
    sb.from('channel_events').select('room_id, starts_on, ends_on, summary, channels(name)').in('room_id', ids).lt('starts_on', fin).gt('ends_on', inicio),
  ]) : [{ data: [] }, { data: [] }, { data: [] }]
  const canal = (e: { channels: unknown }) => (e.channels as { name: string } | null)?.name ?? 'Otro canal'

  const celda = (room: string, dia: string) => {
    const r = (reservas ?? []).find((x) => x.room_id === room && x.check_in <= dia && dia < x.check_out)
    const ext = (externos ?? []).find((x) => x.room_id === room && x.starts_on <= dia && dia < x.ends_on)
    if (r) {
      const g = r.guests as unknown as { full_name: string } | null
      // Una reserva tomada en RentalMundo que se pisa con otro canal es una doble venta: se marca para resolverla
      const choque = ext && r.status !== 'pendiente'
      const titulo = `${g?.full_name ?? 'Reserva'} · ${r.code}${choque ? ` · SE SUPERPONE CON ${canal(ext).toUpperCase()}` : ''}`
      return <td key={dia} className={choque ? 'choque' : r.status === 'pendiente' ? 'pedido' : 'ocupado'} title={titulo}><span className="sr">{titulo}</span>{choque ? '!' : r.check_in === dia ? '●' : ''}</td>
    }
    if (ext) return <td key={dia} className="externo" title={`${canal(ext)}: ${ext.summary ?? 'ocupado'}`}><span className="sr">{canal(ext)}</span>{ext.starts_on === dia ? canal(ext).slice(0, 1) : ''}</td>
    const b = (bloqueos ?? []).find((x) => x.room_id === room && x.starts_on <= dia && dia < x.ends_on)
    if (b) return <td key={dia} className="bloqueo" title={b.reason ?? 'Bloqueado'}><span className="sr">Bloqueado</span></td>
    return <td key={dia}></td>
  }

  return (
    <>
      <header><div><h1>Calendario de {MESES[m - 1]} {y}</h1><p style={{ margin: '.4em 0 0' }} className="chica">Turquesa: reserva tomada (● día de llegada) · Ámbar claro: solicitud por confirmar · Violeta: reservado en otro canal (B = Booking, A = Airbnb…) · Rojo (!): se superpone con otro canal · Gris: bloqueado.</p></div>
        <nav style={{ display: 'flex', gap: 8 }} aria-label="Cambiar de mes"><Link className="btn linea chico" href={`?mes=${anterior}`}>Mes anterior</Link><Link className="btn linea chico" href={`?mes=${siguiente}`}>Mes siguiente</Link></nav></header>
      {ids.length === 0 ? <p className="aviso info">Cargá tus habitaciones para ver el calendario. <Link href="/business/habitaciones">Ir a habitaciones</Link></p> : (
        <div className="calendario" tabIndex={0} aria-label="Ocupación por habitación y día">
          <table>
            <thead><tr><th style={{ textAlign: 'left', position: 'sticky', left: 0, background: 'var(--blanco)' }}>Habitación</th>{dias.map((d) => <th key={d} className={d === hoy ? 'hoy' : undefined}>{Number(d.slice(8))}</th>)}</tr></thead>
            <tbody>{(habitaciones ?? []).map((h) => (
              <tr key={h.id}><th scope="row" style={{ textAlign: 'left', position: 'sticky', left: 0, background: 'var(--blanco)', whiteSpace: 'nowrap' }}>{h.name}</th>{dias.map((d) => celda(h.id, d))}</tr>
            ))}</tbody>
          </table>
        </div>
      )}

      {ids.length > 0 && (
        <div className="dos">
          <section className="tarjeta">
            <h2 className="subtitulo" style={{ fontSize: 22, marginBottom: 12 }}>Bloquear fechas</h2>
            <Formulario accion={crearBloqueo} boton="Bloquear">
              <label>Habitación<select name="room_id" required defaultValue="">{[<option key="" value="" disabled>Elegí</option>, ...(habitaciones ?? []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)]}</select></label>
              <div className="fila">
                <label>Desde<input name="starts_on" type="date" required defaultValue={hoy} /></label>
                <label>Hasta (sin incluir)<input name="ends_on" type="date" required defaultValue={sumarDias(hoy, 1)} /></label>
              </div>
              <label>Motivo<input name="reason" maxLength={120} placeholder="Mantenimiento, uso propio…" /></label>
            </Formulario>
          </section>
          <section className="tarjeta" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
            <h2 className="subtitulo" style={{ fontSize: 22 }}>Bloqueos de este mes</h2>
            {(bloqueos ?? []).length === 0 ? <p className="chica" style={{ margin: 0 }}>No hay fechas bloqueadas.</p> : (bloqueos ?? []).map((b) => (
              <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--linea)', paddingBottom: 8 }}>
                <span>{(habitaciones ?? []).find((h) => h.id === b.room_id)?.name} · {fecha(b.starts_on)} al {fecha(b.ends_on)}{b.reason ? ` · ${b.reason}` : ''}</span>
                <Formulario accion={borrarBloqueo} boton="Quitar" claseBoton="peligro chico" className="" confirmar="¿Quitar este bloqueo?"><input type="hidden" name="id" value={b.id} /></Formulario>
              </div>
            ))}
          </section>
        </div>
      )}
    </>
  )
}
