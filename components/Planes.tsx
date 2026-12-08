import { precioArs, type Plan, type Cambio } from '@/lib/datos'
import { ars } from '@/lib/formato'
import { traducirA } from '@/lib/traducir'
import type { Idioma } from '@/lib/idioma-textos'

const lim = (n: number | null) => (n == null ? 'Sin límite' : n === 0 ? false : String(n)) // el texto se traduce al mostrarlo
const f = (k: string) => (p: Plan) => p.features.includes(k)
/** Pagando el año se cobran 10 meses: 2 de regalo. */
export const MESES_ANUAL = 10

/** Filas de la comparación: solo lo que ya funciona. El texto es de presentación; los valores salen de cada plan en la base. */
const filas = (maxRank: number): [string, ((p: Plan) => string | boolean) | null][] => [
  ['Comisión por reserva', () => '$0'],
  ['Visibilidad', null],
  ['Ficha en el buscador y el mapa', () => true],
  ['Lugar en los resultados', (p) => (p.rank === 0 ? 'Base' : p.rank >= maxRank ? 'Primero' : `+${p.rank}`)],
  ['Insignia Verificado', f('verificado')],
  ['Sello Destacado', f('destacado')],
  ['Descuento RentalMundo (te sube un escalón más)', f('tarifas')],
  ['Contacto', null],
  ['Botón de WhatsApp directo', f('whatsapp')],
  ['Teléfono, email, web y redes', f('contacto')],
  ['Fotos por alojamiento', (p) => lim(p.max_photos)],
  ['Videos tipo reel en tu ficha', (p) => (p.features.includes('videos') ? String(p.max_videos) : false)],
  ['Reservas', null],
  ['Reservas online sin comisión', f('reservas_online')],
  ['Gestor de reservas y calendario', f('reservas')],
  ['Calendario sincronizado con Booking y Airbnb', f('canales')],
  ['Precios por fecha (temporada alta, findes largos), tarifas y promociones', f('tarifas')],
  ['Cobrás la seña online con tu Mercado Pago', f('cobro_mp')],
  ['Desglose de IVA y limpieza para tu factura', f('reservas')],
  ['Llegadas, salidas y lista de limpieza del día', f('reservas')],
  ['Equipo con usuario y pantalla propia (administradores, recepción, limpieza)', (p) => (!p.features.includes('equipo') ? false : p.max_users == null ? 'Sin límite' : String(p.max_users))],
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

export default function Planes({ planes, cambio, actual, l = 'es' }: { planes: Plan[]; cambio: Cambio; actual?: string; l?: Idioma }) {
  const x = traducirA(l)
  const tx = (t: Record<Idioma, string>) => t[l]
  const precio = (p: Plan) => precioArs(p, cambio)
  const base = planes.find((p) => p.features.includes('reservas') && p.max_establishments === 1)
  return (
    <div className="con-periodo" style={{ display: 'grid', gap: 24 }}>
      {/* Mensual o anual: cambia todos los precios a la vez, sin JavaScript (radios + CSS) */}
      <fieldset className="periodo">
        <legend className="sr">{x('Forma de pago')}</legend>
        <label><input type="radio" name="periodo-vista" value="mensual" defaultChecked /><span>{x('Mensual')}</span></label>
        <label><input type="radio" name="periodo-vista" value="anual" /><span>{x('Anual')} <b>{x('2 meses gratis')}</b></span></label>
      </fieldset>
      <div className="planes">
        {planes.map((p) => (
          <article key={p.code} className={`plan${p.code === base?.code ? ' marca' : ''}${p.code === actual ? ' actual' : ''}`}>
            {p.code === actual ? <span className="pop">{x('Tu plan actual')}</span> : p.code === base?.code ? <span className="pop">{x('Recomendado para empezar a vender')}</span> : null}
            <h3>{p.name}</h3>
            {p.tagline && <p className="para">{p.tagline}</p>}
            {precio(p) > 0 ? (<>
              <div className="solo-mensual">
                <p className="monto">{ars(precio(p))} <small>{x('por mes')}</small></p>
                <p className="pesos">{x('Precio final en pesos')}</p>
                <p className="anual">{tx({ es: 'Pagando el año', pt: 'Pagando o ano', en: 'Paying yearly' })}: {ars(precio(p) * MESES_ANUAL)} ({x('2 meses gratis')})</p>
              </div>
              <div className="solo-anual">
                <p className="monto">{ars(precio(p) * MESES_ANUAL)} <small>{x('por año')}</small></p>
                <p className="pesos">{tx({ es: 'Equivale a', pt: 'Equivale a', en: 'Same as' })} {ars(Math.round((precio(p) * MESES_ANUAL) / 12))} {x('por mes')}</p>
                <p className="ahorro">{tx({ es: 'Ahorrás', pt: 'Você economiza', en: 'You save' })} {ars(precio(p) * (12 - MESES_ANUAL))} {tx({ es: 'al año', pt: 'por ano', en: 'a year' })}</p>
              </div>
            </>) : (<>
              <p className="monto">{x('Gratis')}</p>
              <p className="pesos">{x('Para siempre')}</p>
            </>)}
            {GANCHO[p.code] && <p className="gancho">{x(GANCHO[p.code])}</p>}
            {p.max_establishments > 1 && <p className="pesos" style={{ fontWeight: 700, opacity: 1 }}>{ars(precio(p) / p.max_establishments)} {tx({ es: 'por alojamiento con', pt: 'por hospedagem com', en: 'per property with' })} {p.max_establishments}</p>}
            <ul>{(LISTA[p.code] ?? []).map((i) => <li key={i}>{x(i)}</li>)}</ul>
          </article>
        ))}
      </div>

      {base && planes.filter((p) => p.max_establishments > 1).map((p) => {
        const n = Math.min(p.max_establishments, 3)
        const separado = precio(base) * n
        const ahorro = separado - precio(p)
        return ahorro > 0 ? (
          <article key={p.code} className="tarjeta" style={{ background: 'var(--gris)' }}>
            <h3 className="subtitulo" style={{ fontSize: 20 }}>{tx({ es: `¿Tenés ${n} o más alojamientos?`, pt: `Tem ${n} ou mais hospedagens?`, en: `Do you have ${n} or more properties?` })}</h3>
            <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: '10px 0 4px' }}><span>{tx({ es: `${n} planes ${base.name} por separado`, pt: `${n} planos ${base.name} separados`, en: `${n} separate ${base.name} plans` })}</span><s>{ars(separado)}</s></p>
            <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: 0 }}><span>{tx({ es: `Un plan ${p.name}, hasta ${p.max_establishments} alojamientos`, pt: `Um plano ${p.name}, até ${p.max_establishments} hospedagens`, en: `One ${p.name} plan, up to ${p.max_establishments} properties` })}</span><strong>{ars(precio(p))}</strong></p>
            <p style={{ margin: '8px 0 0', fontWeight: 700, color: 'var(--exito)' }}>{tx({ es: 'Ahorrás', pt: 'Você economiza', en: 'You save' })} {ars(ahorro)} {tx({ es: 'por mes, y más con cada alojamiento que sumes', pt: 'por mês, e mais a cada hospedagem que somar', en: 'a month, and more with each property you add' })}</p>
          </article>
        ) : null
      })}

      <div className="tabla" tabIndex={0} aria-label={x('Comparación de planes')}>
        <table className="comparar" style={{ minWidth: 760 }}>
          <thead><tr><th scope="col">{x('Qué incluye')}</th>{planes.map((p) => <th key={p.code} scope="col">{p.name}<br /><small style={{ fontWeight: 500 }}>{precio(p) > 0 ? ars(precio(p)) : x('Gratis')}</small></th>)}</tr></thead>
          <tbody>{filas(Math.max(...planes.map((p) => p.rank))).map(([nombre, valor]) => valor === null
            ? <tr key={nombre} className="grupo"><th colSpan={planes.length + 1} scope="rowgroup">{x(nombre)}</th></tr>
            : <tr key={nombre}><th scope="row" style={{ fontWeight: 500 }}>{x(nombre)}</th>{planes.map((p) => {
                const v = valor(p)
                return v === true ? <td key={p.code} className="si" aria-label={x('Incluido')}>✓</td> : v === false ? <td key={p.code} className="no" aria-label={x('No incluido')}>—</td> : <td key={p.code}>{x(String(v))}</td>
              })}</tr>)}</tbody>
        </table>
      </div>
      <p className="chica" style={{ margin: 0 }}>{x('Precios en pesos argentinos. Pagando el año abonás 10 meses y usás 12. Sin comisión por reserva en ningún plan. Cambiás o cancelás cuando quieras.')}</p>
      <p className="chica" style={{ margin: 0 }}>{x('En camino: avisos al celular, portal del huésped y control de caja. Van a sumarse a los planes sin cambiar el precio de quienes ya estén.')}</p>
    </div>
  )
}
