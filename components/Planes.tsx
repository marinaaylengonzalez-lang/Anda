import type { Plan, Cambio } from '@/lib/datos'
import { enPesos, usd } from '@/lib/formato'

const lim = (n: number | null, uno = '') => (n == null ? 'Sin límite' : n === 0 ? false : `${n}${uno}`)
const f = (k: string) => (p: Plan) => p.features.includes(k)

/** Filas de la comparación: el texto es de presentación; los valores salen de cada plan en la base. */
const FILAS: [string, ((p: Plan) => string | boolean) | null][] = [
  ['Comisión por reserva', () => '$0'],
  ['Visibilidad', null],
  ['Aparecer en el buscador y el mapa', () => true],
  ['Promociones en tu ficha', f('promociones')],
  ['Ubicación destacada en resultados', f('destacado')],
  ['Créditos de publicidad', f('publicidad')],
  ['Contacto', null],
  ['Botón de WhatsApp directo', f('whatsapp')],
  ['Teléfono, email, web y redes', f('contacto')],
  ['ANDÁ Chat', (p) => (p.features.includes('chat_completo') ? 'Completo' : p.features.includes('chat_basico') ? 'Básico' : false)],
  ['Fotos y video', null],
  ['Fotos por alojamiento', (p) => lim(p.max_photos)],
  ['Videos por alojamiento', (p) => lim(p.max_videos)],
  ['Reservas', null],
  ['Gestor de reservas y calendario', f('reservas')],
  ['Solicitudes de reserva online', f('reservas_online')],
  ['Reservas grupales', f('grupos')],
  ['Gestión', null],
  ['Ficha de huéspedes e historial', f('crm')],
  ['Portal digital del huésped', f('portal_huesped')],
  ['Limpieza, mantenimiento y tareas', f('tareas')],
  ['Caja, ingresos y gastos', f('finanzas')],
  ['Mensajes automáticos', f('automatizaciones')],
  ['Usuarios del equipo', (p) => lim(p.max_users)],
  ['ANDÁ AI', f('ai')],
  ['Varios alojamientos', null],
  ['Alojamientos incluidos', (p) => String(p.max_establishments)],
  ['Panel unificado y calendario combinado', f('multi')],
  ['Tarifas y bloqueos en bloque', f('tarifas_en_bloque')],
  ['Reportes comparados por alojamiento', f('reportes_comparados')],
  ['Página de tu marca', f('pagina_marca')],
]

const LISTA: Record<string, string[]> = {
  aparece: ['Tu alojamiento en el buscador y el mapa', 'Datos básicos y servicios'],
  conecta: ['Botón de WhatsApp directo', 'Teléfono, email, web y redes', 'Promociones y estadísticas de visitas'],
  reserva: ['Gestor de reservas y calendario', 'Habitaciones y tarifas', 'Reservas online y manuales, con señas'],
  gestiona: ['Hasta 3 alojamientos en un panel', 'Huéspedes y portal del huésped', 'Limpieza, equipo, caja y gastos'],
  crece: ['Hasta 10 alojamientos', 'Tarifas en bloque y reportes comparados', 'Ubicación destacada, publicidad y ANDÁ AI'],
}

export default function Planes({ planes, cambio, actual }: { planes: Plan[]; cambio: Cambio; actual?: string }) {
  const tc = cambio?.ars_per_usd
  const base = planes.find((p) => p.features.includes('reservas') && p.max_establishments === 1)
  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <div className="planes">
        {planes.map((p) => (
          <article key={p.code} className={`plan${p.code === base?.code ? ' marca' : ''}${p.code === actual ? ' actual' : ''}`}>
            {p.code === actual ? <span className="pop">Tu plan actual</span> : p.code === base?.code ? <span className="pop">Recomendado para empezar a vender</span> : null}
            <h3>{p.name}</h3>
            {p.tagline && <p className="para">{p.tagline}</p>}
            <p className="monto">{usd(p.usd_price)} {Number(p.usd_price) > 0 && <small>por mes</small>}</p>
            <p className="pesos">{Number(p.usd_price) > 0 ? (tc ? `Aprox. ${enPesos(p.usd_price, tc)} por mes` : 'Se cobra en pesos') : 'Para siempre'}</p>
            {p.max_establishments > 1 && <p className="pesos" style={{ fontWeight: 700, opacity: 1 }}>USD {(Number(p.usd_price) / p.max_establishments).toLocaleString('es-AR', { maximumFractionDigits: 1 })} por alojamiento con {p.max_establishments}</p>}
            <ul>{(LISTA[p.code] ?? []).map((x) => <li key={x}>{x}</li>)}</ul>
          </article>
        ))}
      </div>

      {base && planes.filter((p) => p.max_establishments > 1).length > 0 && (
        <div className="planes">
          {planes.filter((p) => p.max_establishments > 1).map((p) => {
            const separado = Number(base.usd_price) * p.max_establishments
            const ahorro = separado - Number(p.usd_price)
            return ahorro > 0 ? (
              <article key={p.code} className="tarjeta" style={{ background: 'var(--gris)' }}>
                <h3 className="subtitulo" style={{ fontSize: 20 }}>¿Tenés {p.max_establishments} alojamientos?</h3>
                <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: '10px 0 4px' }}><span>{p.max_establishments} planes {base.name} por separado</span><s>USD {separado}</s></p>
                <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: 0 }}><span>Un plan {p.name}, con más herramientas</span><strong>USD {Number(p.usd_price)}</strong></p>
                <p style={{ margin: '8px 0 0', fontWeight: 700, color: 'var(--exito)' }}>Ahorrás USD {ahorro} por mes{tc ? ` (aprox. ${enPesos(ahorro, tc)})` : ''}</p>
              </article>
            ) : null
          })}
        </div>
      )}

      <div className="tabla" tabIndex={0} aria-label="Comparación de planes">
        <table className="comparar" style={{ minWidth: 760 }}>
          <thead><tr><th scope="col">Qué incluye</th>{planes.map((p) => <th key={p.code} scope="col">{p.name}<br /><small style={{ fontWeight: 500 }}>{usd(p.usd_price)}</small></th>)}</tr></thead>
          <tbody>{FILAS.map(([nombre, valor]) => valor === null
            ? <tr key={nombre} className="grupo"><th colSpan={planes.length + 1} scope="rowgroup">{nombre}</th></tr>
            : <tr key={nombre}><th scope="row" style={{ fontWeight: 500 }}>{nombre}</th>{planes.map((p) => {
                const v = valor(p)
                return v === true ? <td key={p.code} className="si" aria-label="Incluido">✓</td> : v === false ? <td key={p.code} className="no" aria-label="No incluido">—</td> : <td key={p.code}>{v}</td>
              })}</tr>)}</tbody>
        </table>
      </div>
      {tc && cambio && <p className="chica" style={{ margin: 0 }}>Precio fijo en dólares, cobrado en pesos al tipo de cambio del día del cobro. Referencia: USD 1 = {enPesos(1, tc)?.replace(/,00$/, '')} ({cambio.source}).</p>}
    </div>
  )
}
