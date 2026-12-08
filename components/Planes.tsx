import { precioArs, type Plan, type Cambio } from '@/lib/datos'
import { ars } from '@/lib/formato'

const lim = (n: number | null) => (n == null ? 'Sin límite' : n === 0 ? false : String(n))
const f = (k: string) => (p: Plan) => p.features.includes(k)
/** Pagando el año se cobran 10 meses: 2 de regalo. */
export const MESES_ANUAL = 10

/** Filas de la comparación: solo lo que ya funciona. El texto es de presentación; los valores salen de cada plan en la base. */
const filas = (maxRank: number): [string, ((p: Plan) => string | boolean) | null][] => [
  ['Comisión por reserva', () => '$0'],
  ['Visibilidad', null],
  ['Ficha en el buscador y el mapa', () => true],
  ['Lugar en los resultados', (p) => (p.rank === 0 ? 'Base' : p.rank >= maxRank ? 'Primero' : `Sube ${p.rank} ${p.rank === 1 ? 'escalón' : 'escalones'}`)],
  ['Insignia Verificado', f('verificado')],
  ['Sello Destacado', f('destacado')],
  ['Descuento RentalMundo (te sube un escalón más)', f('tarifas')],
  ['Contacto', null],
  ['Botón de WhatsApp directo', f('whatsapp')],
  ['Teléfono, email, web y redes', f('contacto')],
  ['Fotos por alojamiento', (p) => lim(p.max_photos)],
  ['Videos tipo reel en tu ficha', (p) => (p.features.includes('videos') ? `Hasta ${p.max_videos}` : false)],
  ['Reservas', null],
  ['Reservas online sin comisión', f('reservas_online')],
  ['Gestor de reservas y calendario', f('reservas')],
  ['Calendario sincronizado con Booking y Airbnb', f('canales')],
  ['Precios por fecha (temporada alta, findes largos), tarifas y promociones', f('tarifas')],
  ['Cobrás la seña online con tu Mercado Pago', f('cobro_mp')],
  ['Desglose de IVA y limpieza para tu factura', f('reservas')],
  ['Llegadas, salidas y lista de limpieza del día', f('reservas')],
  ['Equipo con usuario y pantalla propia (administradores, recepción, limpieza)', (p) => (!p.features.includes('equipo') ? false : p.max_users == null ? 'Sin límite' : `Hasta ${p.max_users} personas`)],
  ['Responder opiniones de huéspedes', f('responder_resenas')],
  ['Datos y clientes', null],
  ['Visitas, consultas y tu lugar en la ciudad', f('estadisticas_basicas')],
  ['Estadísticas de reservas', f('estadisticas_reservas')],
  ['Ocupación, ingresos y tarifa promedio', f('reportes_ocupacion')],
  ['Ficha de huéspedes: quién vuelve y cuánto gastó', f('crm')],
  ['Mensajes listos por WhatsApp', f('mensajes')],
  ['Varios alojamientos', null],
  ['Alojamientos incluidos', (p) => String(p.max_establishments)],
  ['Tu alojamiento en nuestras publicidades en Instagram y Facebook', f('publicidad_redes')],
  ['Soporte prioritario por WhatsApp', f('soporte_prioritario')],
]

/** Lo que más vende de cada plan y lo que suma respecto del anterior. */
const GANCHO: Record<string, string> = {
  aparece: 'Gratis para siempre, sin tarjeta',
  conecta: 'Insignia Verificado y aparecés antes que los perfiles gratis',
  reserva: 'Reservas online sin comisión. Probalo 30 días gratis',
  gestiona: 'Cobrás la seña con tu Mercado Pago y sumás videos tipo reel',
  pro: 'Primero en los resultados y en nuestras publicidades en redes',
}
const LISTA: Record<string, string[]> = {
  aparece: ['Tu ficha en el buscador y el mapa', 'Hasta 5 fotos', 'Las opiniones de tus huéspedes'],
  conecta: ['Botón de WhatsApp con las fechas ya escritas', 'Teléfono, email, web y redes', 'Hasta 20 fotos', 'Cuántos te visitan, cuántos te escriben y en qué lugar aparecés'],
  reserva: ['Todo lo de Conectá, más:', 'Reservas online y gestor con calendario', 'Sincronizado con Booking y Airbnb', 'Tarifas, promociones y descuento RentalMundo', 'Respondés opiniones · 40 fotos'],
  gestiona: ['Todo lo de Reservá, más:', 'Seña online con tu Mercado Pago, sin comisión de RentalMundo', 'Videos tipo reel en tu ficha (hasta 3)', 'Ficha de huéspedes: quién vuelve y cuánto gastó', 'Ocupación, ingresos y tarifa promedio', 'Mensajes listos: recordatorio, opinión y volver', 'Hasta 80 fotos'],
  pro: ['Todo lo de Gestioná, más:', 'Salís en nuestras publicidades en Instagram y Facebook', 'Hasta 10 alojamientos con distinta dirección', 'Hasta 10 videos y fotos sin límite', 'Soporte prioritario por WhatsApp'],
}

export default function Planes({ planes, cambio, actual }: { planes: Plan[]; cambio: Cambio; actual?: string }) {
  const precio = (p: Plan) => precioArs(p, cambio)
  const base = planes.find((p) => p.features.includes('reservas') && p.max_establishments === 1)
  return (
    <div className="con-periodo" style={{ display: 'grid', gap: 24 }}>
      {/* Mensual o anual: cambia todos los precios a la vez, sin JavaScript (radios + CSS) */}
      <fieldset className="periodo">
        <legend className="sr">Forma de pago</legend>
        <label><input type="radio" name="periodo-vista" value="mensual" defaultChecked /><span>Mensual</span></label>
        <label><input type="radio" name="periodo-vista" value="anual" /><span>Anual <b>2 meses gratis</b></span></label>
      </fieldset>
      <div className="planes">
        {planes.map((p) => (
          <article key={p.code} className={`plan${p.code === base?.code ? ' marca' : ''}${p.code === actual ? ' actual' : ''}`}>
            {p.code === actual ? <span className="pop">Tu plan actual</span> : p.code === base?.code ? <span className="pop">Recomendado para empezar a vender</span> : null}
            <h3>{p.name}</h3>
            {p.tagline && <p className="para">{p.tagline}</p>}
            {precio(p) > 0 ? (<>
              <div className="solo-mensual">
                <p className="monto">{ars(precio(p))} <small>por mes</small></p>
                <p className="pesos">Precio final en pesos</p>
                <p className="anual">Pagando el año: {ars(precio(p) * MESES_ANUAL)} (2 meses gratis)</p>
              </div>
              <div className="solo-anual">
                <p className="monto">{ars(precio(p) * MESES_ANUAL)} <small>por año</small></p>
                <p className="pesos">Equivale a {ars(Math.round((precio(p) * MESES_ANUAL) / 12))} por mes</p>
                <p className="ahorro">Ahorrás {ars(precio(p) * (12 - MESES_ANUAL))} al año</p>
              </div>
            </>) : (<>
              <p className="monto">Gratis</p>
              <p className="pesos">Para siempre</p>
            </>)}
            {GANCHO[p.code] && <p className="gancho">{GANCHO[p.code]}</p>}
            {p.max_establishments > 1 && <p className="pesos" style={{ fontWeight: 700, opacity: 1 }}>{ars(precio(p) / p.max_establishments)} por alojamiento con {p.max_establishments}</p>}
            <ul>{(LISTA[p.code] ?? []).map((x) => <li key={x}>{x}</li>)}</ul>
          </article>
        ))}
      </div>

      {base && planes.filter((p) => p.max_establishments > 1).map((p) => {
        const n = Math.min(p.max_establishments, 3)
        const separado = precio(base) * n
        const ahorro = separado - precio(p)
        return ahorro > 0 ? (
          <article key={p.code} className="tarjeta" style={{ background: 'var(--gris)' }}>
            <h3 className="subtitulo" style={{ fontSize: 20 }}>¿Tenés {n} o más alojamientos?</h3>
            <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: '10px 0 4px' }}><span>{n} planes {base.name} por separado</span><s>{ars(separado)}</s></p>
            <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: 0 }}><span>Un plan {p.name}, hasta {p.max_establishments} alojamientos</span><strong>{ars(precio(p))}</strong></p>
            <p style={{ margin: '8px 0 0', fontWeight: 700, color: 'var(--exito)' }}>Ahorrás {ars(ahorro)} por mes, y más con cada alojamiento que sumes</p>
          </article>
        ) : null
      })}

      <div className="tabla" tabIndex={0} aria-label="Comparación de planes">
        <table className="comparar" style={{ minWidth: 760 }}>
          <thead><tr><th scope="col">Qué incluye</th>{planes.map((p) => <th key={p.code} scope="col">{p.name}<br /><small style={{ fontWeight: 500 }}>{precio(p) > 0 ? ars(precio(p)) : 'Gratis'}</small></th>)}</tr></thead>
          <tbody>{filas(Math.max(...planes.map((p) => p.rank))).map(([nombre, valor]) => valor === null
            ? <tr key={nombre} className="grupo"><th colSpan={planes.length + 1} scope="rowgroup">{nombre}</th></tr>
            : <tr key={nombre}><th scope="row" style={{ fontWeight: 500 }}>{nombre}</th>{planes.map((p) => {
                const v = valor(p)
                return v === true ? <td key={p.code} className="si" aria-label="Incluido">✓</td> : v === false ? <td key={p.code} className="no" aria-label="No incluido">—</td> : <td key={p.code}>{v}</td>
              })}</tr>)}</tbody>
        </table>
      </div>
      <p className="chica" style={{ margin: 0 }}>Precios en pesos argentinos. Pagando el año abonás 10 meses y usás 12. Sin comisión por reserva en ningún plan. Cambiás o cancelás cuando quieras.</p>
      <p className="chica" style={{ margin: 0 }}>En camino: avisos al celular, portal del huésped y control de caja. Van a sumarse a los planes sin cambiar el precio de quienes ya estén.</p>
    </div>
  )
}
