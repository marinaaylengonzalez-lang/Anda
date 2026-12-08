import Link from 'next/link'
import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { ESTADOS, fecha, hoyAR, noches, sumarDias } from '@/lib/formato'
import { crearBloqueo, borrarBloqueo } from '../acciones'
import IrAHoy from '@/components/IrAHoy'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export default async function Calendario({ searchParams }: { searchParams: Promise<{ mes?: string; vista?: string }> }) {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('reservas')) {
    const plan = planQueIncluye(await getPlanes(sb), 'reservas')
    return (<><header><h1>Calendario</h1></header><Bloqueado funcion="El calendario de disponibilidad" plan={plan?.name} detalle="Mirá de un vistazo qué habitaciones están libres, quién llega y quién se va, y bloqueá fechas por mantenimiento o uso propio." /></>)
  }
  const { mes: mesParam, vista } = await searchParams
  const grilla = vista === 'grilla'
  const hoy = hoyAR()
  const mes = mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam) ? mesParam : hoy.slice(0, 7)
  const [y, m] = mes.split('-').map(Number)
  const inicio = `${mes}-01`
  const fin = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)
  const dias: string[] = []
  for (let d = inicio; d < fin; d = sumarDias(d, 1)) dias.push(d)
  const anterior = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)
  const siguiente = fin.slice(0, 7)

  const { data: habitaciones } = await sb.from('rooms').select('id, name, type_name').eq('establishment_id', est.id).eq('active', true).order('type_name').order('name')
  const ids = (habitaciones ?? []).map((h) => h.id)
  const [{ data: reservas }, { data: bloqueos }, { data: externos }] = ids.length ? await Promise.all([
    sb.from('reservations').select('room_id, check_in, check_out, status, code, guests(full_name)').eq('establishment_id', est.id).lt('check_in', fin).gt('check_out', inicio).neq('status', 'cancelada'),
    sb.from('availability_blocks').select('id, room_id, starts_on, ends_on, reason').in('room_id', ids).lt('starts_on', fin).gt('ends_on', inicio).order('starts_on'),
    sb.from('channel_events').select('room_id, starts_on, ends_on, summary, channels(name)').in('room_id', ids).lt('starts_on', fin).gt('ends_on', inicio),
  ]) : [{ data: [] }, { data: [] }, { data: [] }]
  const canal = (e: { channels: unknown }) => (e.channels as { name: string } | null)?.name ?? 'Otro canal'

  const diaLargo = (d: string) => `${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1]}`
  const semanal = (d: string) => new Date(d + 'T00:00:00Z').getUTCDay()
  const ultimo = dias[dias.length - 1]
  // Clases de columna: fin de semana, lunes (separa semanas) y hoy
  const col = (d: string) => [semanal(d) % 6 === 0 && 'finde', semanal(d) === 1 && 'lunes', d === hoy && 'es-hoy'].filter(Boolean).join(' ')
  const tipoRes = (status: string, choque: boolean) => choque ? 'choque' : status === 'pendiente' ? 'pedido' : status === 'sena_pendiente' ? 'sena'
    : status === 'check_in' ? 'alojado' : status === 'finalizada' ? 'fin' : 'ocupado'
  // Noches visibles desde `dia` hasta el fin de la estadía o del mes (para el ancho del nombre)
  const visibles = (dia: string, hasta: string) => Math.max(1, Math.min(dias.length - dias.indexOf(dia), noches(dia, hasta)))

  // Cada celda es tocable: un día libre abre "Cargar reserva" con esa unidad y fecha; una estadía se abre en la lista.
  const celda = (room: { id: string; name: string }, dia: string) => {
    const r = (reservas ?? []).find((x) => x.room_id === room.id && x.check_in <= dia && dia < x.check_out)
    const ext = (externos ?? []).find((x) => x.room_id === room.id && x.starts_on <= dia && dia < x.ends_on)
    const c = col(dia)
    if (r) {
      const g = r.guests as unknown as { full_name: string } | null
      // Una reserva de RentalMundo que se pisa con otro canal es una doble venta: se marca para resolverla
      const choque = !!ext && r.status !== 'pendiente'
      const tipo = tipoRes(r.status, choque)
      const titulo = `${room.name}, ${diaLargo(dia)}: ${g?.full_name ?? 'Reserva'} · ${r.code} · ${ESTADOS[r.status] ?? ''}${choque ? ` · se superpone con ${canal(ext)}` : ''}`
      const ini = r.check_in === dia || dia === inicio
      const fin = sumarDias(dia, 1) === r.check_out || dia === ultimo
      const n = noches(r.check_in, r.check_out)
      return <td key={dia} className={c}><Link className={`bar ${tipo}${ini ? ' abre' : ''}${fin ? ' cierra' : ''}${r.check_in === dia ? ' llega' : ''}`} href={`/business/reservas?ver=todas&abrir=${r.code}#r-${r.code}`} aria-label={titulo} title={titulo}>
        {ini && <span className="nombre" style={{ '--n': visibles(dia, r.check_out) } as React.CSSProperties} aria-hidden="true">{choque ? '⚠ ' : ''}{g?.full_name.split(' ')[0] ?? 'Reserva'} <small>· {n}n</small></span>}
      </Link></td>
    }
    if (ext) {
      const ini = ext.starts_on === dia || dia === inicio
      return <td key={dia} className={c} title={`${canal(ext)}: ${ext.summary ?? 'ocupado'}`}><span className={`bar externo${ini ? ' abre' : ''}${sumarDias(dia, 1) === ext.ends_on || dia === ultimo ? ' cierra' : ''}`}>
        <span className="sr">{room.name}, {diaLargo(dia)}: reservado en {canal(ext)}</span>
        {ini && <span className="nombre" style={{ '--n': visibles(dia, ext.ends_on) } as React.CSSProperties} aria-hidden="true">{canal(ext)}</span>}
      </span></td>
    }
    const b = (bloqueos ?? []).find((x) => x.room_id === room.id && x.starts_on <= dia && dia < x.ends_on)
    if (b) {
      const ini = b.starts_on === dia || dia === inicio
      return <td key={dia} className={c} title={b.reason ?? 'Bloqueado'}><span className={`bar bloqueo${ini ? ' abre' : ''}${sumarDias(dia, 1) === b.ends_on || dia === ultimo ? ' cierra' : ''}`}>
        <span className="sr">{room.name}, {diaLargo(dia)}: bloqueado</span>
        {ini && <span className="nombre" style={{ '--n': visibles(dia, b.ends_on) } as React.CSSProperties} aria-hidden="true">{b.reason || 'Bloqueado'}</span>}
      </span></td>
    }
    if (dia < hoy) return <td key={dia} className={`pasado ${c}`}></td>
    return <td key={dia} className={`libre ${c}`}><Link href={`/business/reservas/nueva?${new URLSearchParams({ desde: dia, hasta: sumarDias(dia, 1), room: room.id })}`} aria-label={`${room.name}, ${diaLargo(dia)}: libre. Cargar reserva`}><span aria-hidden="true">+</span></Link></td>
  }

  // Unidades tomadas cada día (reservas confirmadas, otros canales y bloqueos)
  const tomadasEl = (d: string) => new Set([
    ...(reservas ?? []).filter((r) => r.status !== 'pendiente' && r.check_in <= d && d < r.check_out),
    ...(externos ?? []).filter((x) => x.starts_on <= d && d < x.ends_on),
    ...(bloqueos ?? []).filter((x) => x.starts_on <= d && d < x.ends_on),
  ].map((x) => x.room_id))
  const total = ids.length
  const ocupacionMes = total ? Math.round((dias.reduce((t, d) => t + tomadasEl(d).size, 0) / (total * dias.length)) * 100) : 0
  const enMes = hoy.slice(0, 7) === mes
  const llegaHoy = (reservas ?? []).filter((r) => r.check_in === hoy && r.status !== 'cancelada').length
  const saleHoy = (reservas ?? []).filter((r) => r.check_out === hoy).length

  // Agenda: lo que pasa cada día, en una lista que se lee bien en el celular
  const nombre = (r: { guests: unknown }) => (r.guests as { full_name: string } | null)?.full_name ?? 'Huésped'
  const unidad = (id: string) => (habitaciones ?? []).find((h) => h.id === id)?.name ?? ''
  const agenda = dias.filter((d) => d >= hoy || mes < hoy.slice(0, 7)).map((d) => {
    const tomadas = tomadasEl(d)
    const res = (reservas ?? []).filter((r) => r.check_in <= d && d < r.check_out)
    return {
      d, tomadas: tomadas.size,
      llegan: (reservas ?? []).filter((r) => r.check_in === d),
      salen: (reservas ?? []).filter((r) => r.check_out === d),
      canales: (externos ?? []).filter((x) => x.starts_on === d),
      libres: (habitaciones ?? []).filter((h) => !tomadas.has(h.id) && !res.some((r) => r.room_id === h.id)),
    }
  })
  const SEMANA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
  const evento = (clase: string, ico: string, titulo: string, detalle: string, href?: string, key?: string) => {
    const cuerpo = <><span className="ico" aria-hidden="true">{ico}</span><span><b>{titulo}</b><small>{detalle}</small></span></>
    return href ? <Link key={key} className={`evento ${clase}`} href={href}>{cuerpo}</Link> : <span key={key} className={`evento ${clase}`}>{cuerpo}</span>
  }

  return (
    <>
      <header><div><h1 style={{ textTransform: 'capitalize' }}>{MESES[m - 1]} {y}</h1><p className="chica" style={{ margin: '.4em 0 0' }}>Tocá una habitación libre para cargar una reserva, o una reserva para verla.</p></div>
        <nav className="meses" aria-label="Cambiar de mes"><Link className="btn linea chico" href={`?mes=${anterior}${grilla ? '&vista=grilla' : ''}`} aria-label="Mes anterior">‹</Link><Link className="btn linea chico" href={grilla ? '?vista=grilla' : '?'}>Hoy</Link><Link className="btn linea chico" href={`?mes=${siguiente}${grilla ? '&vista=grilla' : ''}`} aria-label="Mes siguiente">›</Link>
          <Link className="btn linea chico solo-movil" href={`?mes=${mes}${grilla ? '' : '&vista=grilla'}`}>{grilla ? 'Ver agenda' : 'Ver grilla'}</Link></nav></header>
      {ids.length > 0 && (
        <div className="cal-resumen">
          <div><small>Ocupación del mes</small><strong>{ocupacionMes}%</strong><span className="medidor" style={{ '--p': `${ocupacionMes}%` } as React.CSSProperties} aria-hidden="true" /></div>
          {enMes && <><div><small>Llegan hoy</small><strong>{llegaHoy}</strong></div>
            <div><small>Salen hoy</small><strong>{saleHoy}</strong></div>
            <div><small>Libres esta noche</small><strong>{total - tomadasEl(hoy).size} de {total}</strong></div></>}
        </div>
      )}
      <div className={`vistas${grilla ? ' ver-grilla' : ''}`}>
      <ul className="leyenda" aria-label="Referencias">
        <li><i className="ocupado" />Confirmada</li><li><i className="alojado" />Alojado ahora</li><li><i className="sena" />Esperando seña</li><li><i className="pedido" />Por confirmar</li><li><i className="externo" />Otro canal</li><li><i className="bloqueo" />Bloqueada</li><li><i className="choque" />Se superpone</li>
      </ul>
      {ids.length === 0 ? <p className="aviso info">Cargá tus habitaciones para ver el calendario. <Link href="/business/habitaciones">Ir a habitaciones</Link></p> : <>
        <ol className="agenda" aria-label="Agenda del mes">
          {agenda.map((a, i) => [
            (i === 0 || semanal(a.d) === 1) && <li key={`s${a.d}`} className="semana" aria-hidden="true">{i === 0 && a.d === hoy ? 'Desde hoy' : `Semana del ${Number(a.d.slice(8))}`}</li>,
            <li key={a.d} className={col(a.d) || undefined} aria-current={a.d === hoy ? 'date' : undefined}>
              <div className="dia"><small>{SEMANA[semanal(a.d)]}</small><strong>{Number(a.d.slice(8))}</strong></div>
              <div className="eventos">
                <p className="ocupacion"><span className="barra" style={{ '--p': `${Math.round((a.tomadas / total) * 100)}%` } as React.CSSProperties} aria-hidden="true" />{a.tomadas} de {total} ocupadas</p>
                {a.llegan.map((r) => evento(tipoRes(r.status, false), '→', `Llega ${nombre(r)}`, `${unidad(r.room_id)} · ${noches(r.check_in, r.check_out)} noches${r.status === 'pendiente' ? ' · por confirmar' : ''}`, `/business/reservas?ver=todas&abrir=${r.code}#r-${r.code}`, `l${r.code}`))}
                {a.salen.map((r) => evento('fin', '←', `Se va ${nombre(r)}`, `${unidad(r.room_id)} · queda para limpiar`, `/business/reservas?ver=todas&abrir=${r.code}#r-${r.code}`, `s${r.code}`))}
                {a.canales.map((x, j) => evento('externo', '•', canal(x), unidad(x.room_id), undefined, `c${j}`))}
                {a.llegan.length + a.salen.length + a.canales.length === 0 && <p className="tranquilo">Sin entradas ni salidas.</p>}
                {a.d >= hoy && a.libres.length > 0 && <p className="libres"><span>Libres:</span>{a.libres.map((h) => <Link key={h.id} href={`/business/reservas/nueva?${new URLSearchParams({ desde: a.d, hasta: sumarDias(a.d, 1), room: h.id })}`} aria-label={`${h.name} libre: cargar reserva`}>+ {h.name}</Link>)}</p>}
              </div>
            </li>,
          ])}
        </ol>
        <div className="calendario" tabIndex={0} aria-label="Ocupación por habitación y día">
          <table>
            <thead><tr><th className="unidad" scope="col">Unidad</th>{dias.map((d) => <th key={d} scope="col" className={col(d) || undefined} aria-current={d === hoy ? 'date' : undefined}><small>{SEMANA[semanal(d)].slice(0, 3)}</small><b>{Number(d.slice(8))}</b></th>)}</tr></thead>
            <tbody>{(habitaciones ?? []).map((h) => (
              <tr key={h.id}><th scope="row" className="unidad" title={h.name}><b>{h.name}</b>{h.type_name && h.type_name !== h.name && <small>{h.type_name}</small>}</th>{dias.map((d) => celda(h, d))}</tr>
            ))}</tbody>
            <tfoot><tr><th scope="row" className="unidad">Libres</th>{dias.map((d) => {
              const libres = total - tomadasEl(d).size
              return <td key={d} className={`${col(d)} ${libres === 0 ? 'lleno' : libres === total ? 'todo' : ''}`}>{d < hoy ? '' : libres}</td>
            })}</tr></tfoot>
          </table>
          <IrAHoy />
        </div>
      </>}
      </div>

      {ids.length > 0 && (
        <div className="dos">
          <section className="tarjeta" id="bloquear">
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
