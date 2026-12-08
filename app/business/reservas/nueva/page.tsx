import Link from 'next/link'
import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { plata, esFecha, fecha, hoyAR, noches, sumarDias } from '@/lib/formato'
import { disponibles } from '@/lib/reservas'
import { crearReservaManual } from '../../acciones'

type Busqueda = { desde?: string; hasta?: string; adultos?: string; ninos?: string; room?: string }

/** Cargar una reserva en dos pasos, pensado para el celular: 1) fechas y personas → 2) elegir lo libre y anotar al huésped. */
export default async function NuevaReserva({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  const ars = plata(est.moneda) // precios en la moneda del alojamiento (pesos o reales)
  if (!tiene('reservas')) {
    const plan = planQueIncluye(await getPlanes(sb), 'reservas')
    return (<><header><h1>Cargar reserva</h1></header><Bloqueado funcion="Cargar reservas" plan={plan?.name} detalle="Anotá las reservas que te llegan por WhatsApp o teléfono y el sistema te avisa si una fecha ya está ocupada." /></>)
  }
  const sp = await searchParams
  const hoy = hoyAR()
  const desde = esFecha(sp.desde) ? sp.desde : null
  const hasta = esFecha(sp.hasta) && desde && sp.hasta > desde ? sp.hasta : null
  const adultos = Math.min(Math.max(Number(sp.adultos) || 2, 1), 30)
  const ninos = Math.min(Math.max(Number(sp.ninos) || 0, 0), 30)
  const personas = adultos + ninos
  const libres = desde && hasta ? await disponibles(sb, est.id, desde, hasta, personas) : null
  const { data: tarifas } = libres?.length ? await sb.from('rate_plans').select('id, name').eq('establishment_id', est.id).eq('active', true).order('name') : { data: [] }
  const elegida = libres?.find((h) => h.id === sp.room) ?? (libres?.length === 1 ? libres[0] : undefined)

  return (
    <>
      <header><div><p className="chica" style={{ margin: 0 }}><Link href="/business/reservas">Reservas</Link></p><h1>Cargar reserva</h1></div></header>

      <section className="tarjeta paso" aria-labelledby="p1">
        <h2 id="p1" className="subtitulo"><span className="num-paso" aria-hidden="true">1</span> ¿Cuándo y cuántos?</h2>
        <form className="form" method="get">
          <div className="fila fila-2">
            <label>Entrada<input name="desde" type="date" required min={sumarDias(hoy, -60)} defaultValue={desde ?? hoy} /></label>
            <label>Salida<input name="hasta" type="date" required defaultValue={hasta ?? sumarDias(desde ?? hoy, 1)} /></label>
          </div>
          <div className="fila fila-2">
            <label>Adultos<input name="adultos" type="number" inputMode="numeric" min={1} max={30} required defaultValue={adultos} /></label>
            <label>Niños<input name="ninos" type="number" inputMode="numeric" min={0} max={30} defaultValue={ninos} /></label>
          </div>
          <button className="btn oscuro grande" type="submit">Ver qué tengo libre</button>
        </form>
        {sp.desde && !hasta && <p className="aviso error" role="alert">La salida tiene que ser después de la entrada.</p>}
      </section>

      {libres && desde && hasta && (
        <section className="tarjeta paso" aria-labelledby="p2">
          <h2 id="p2" className="subtitulo"><span className="num-paso" aria-hidden="true">2</span> Elegí y anotá al huésped</h2>
          <p className="chica" style={{ margin: 0 }}>{fecha(desde)} al {fecha(hasta)} · {noches(desde, hasta)} {noches(desde, hasta) === 1 ? 'noche' : 'noches'} · {personas} {personas === 1 ? 'persona' : 'personas'}</p>
          {libres.length === 0 ? (
            <p className="aviso info" role="status">No queda nada libre para esas fechas y {personas} personas. Probá con otras fechas o menos personas, o mirá el <Link href={`/business/calendario?mes=${desde.slice(0, 7)}`}>calendario</Link>.</p>
          ) : (
            <Formulario key={`${desde}${hasta}${personas}`} accion={crearReservaManual} boton="Guardar reserva" claseBoton="grande"
              terminado={<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}><Link className="btn oscuro" href="/business/reservas">Ver reservas</Link><Link className="btn linea" href="/business/reservas/nueva">Cargar otra</Link></div>}>
              <input type="hidden" name="check_in" value={desde} /><input type="hidden" name="check_out" value={hasta} />
              <input type="hidden" name="adults" value={adultos} /><input type="hidden" name="children" value={ninos} />
              <fieldset className="opciones">
                <legend>Habitación o cabaña ({libres.length} {libres.length === 1 ? 'libre' : 'libres'})</legend>
                {libres.map((h) => (
                  <label key={h.id} className="opcion">
                    <input type="radio" name="room_id" value={h.id} required defaultChecked={h.id === elegida?.id} />
                    <span><b>{h.type_name !== h.name ? `${h.type_name} · ${h.name}` : h.name}</b><small>Hasta {h.capacity} personas</small></span>
                    <strong>{h.total != null ? ars(h.total) : 'Sin precio'}</strong>
                  </label>
                ))}
              </fieldset>
              <label>Nombre del huésped<input name="guest_name" required minLength={2} maxLength={120} autoComplete="off" /></label>
              <label>WhatsApp o teléfono<input name="guest_phone" type="tel" inputMode="tel" maxLength={25} placeholder="Con código de área" /></label>
              <details className="mas-datos">
                <summary>Más datos (opcional)</summary>
                <div className="form" style={{ marginTop: 12 }}>
                  <label>Email<input name="guest_email" type="email" inputMode="email" maxLength={160} /></label>
                  <label>Total acordado (ARS)<input name="total_ars" type="number" inputMode="numeric" min={0} step={1} /><span className="ayuda">Si lo dejás vacío, usamos el precio que figura arriba.</span></label>
                  {(tarifas ?? []).length > 0 && <label>Tarifa<select name="plan" defaultValue=""><option value="">Estándar</option>{(tarifas ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
                  <label>Notas<textarea name="notes" maxLength={2000} style={{ minHeight: 80 }} placeholder="Llega tarde, viene con mascota…" /></label>
                </div>
              </details>
              <fieldset className="segmentos">
                <legend>¿Cómo llegó?</legend>
                {[['whatsapp', 'WhatsApp'], ['telefono', 'Teléfono'], ['manual', 'En persona'], ['otro', 'Otro']].map(([v, t]) => (
                  <label key={v}><input type="radio" name="source" value={v} defaultChecked={v === 'whatsapp'} /><span>{t}</span></label>
                ))}
              </fieldset>
              <fieldset className="segmentos">
                <legend>Estado</legend>
                {[['confirmada', 'Confirmada'], ['sena_pendiente', 'Falta la seña'], ['pendiente', 'A confirmar']].map(([v, t]) => (
                  <label key={v}><input type="radio" name="status" value={v} defaultChecked={v === 'confirmada'} /><span>{t}</span></label>
                ))}
              </fieldset>
            </Formulario>
          )}
        </section>
      )}
    </>
  )
}
