/** Lectura y armado de calendarios iCal (RFC 5545), lo justo para fechas de ocupación. Sin librerías. */

export type Evento = { desde: string; hasta: string; titulo: string; uid: string }

const fecha8 = (v: string) => (/^\d{8}/.test(v) ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` : null)
const masUnDia = (d: string) => { const f = new Date(d + 'T12:00:00Z'); f.setUTCDate(f.getUTCDate() + 1); return f.toISOString().slice(0, 10) }
const limpiar = (t: string) => t.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()

export function leerIcal(texto: string, ignorar?: RegExp): Evento[] {
  // Las líneas largas siguen en la próxima con un espacio adelante
  const lineas = texto.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/)
  const eventos: Evento[] = []
  let ev: Partial<Evento> & { cancelado?: boolean } | null = null
  for (const l of lineas) {
    if (l === 'BEGIN:VEVENT') { ev = {}; continue }
    if (l === 'END:VEVENT') {
      if (ev?.desde && !ev.cancelado && !(ignorar && ignorar.test(ev.titulo ?? ''))) {
        const hasta = ev.hasta && ev.hasta > ev.desde ? ev.hasta : masUnDia(ev.desde)
        eventos.push({ desde: ev.desde, hasta, titulo: (ev.titulo ?? 'Ocupado').slice(0, 120), uid: (ev.uid ?? '').slice(0, 200) })
      }
      ev = null
      continue
    }
    if (!ev) continue
    const i = l.indexOf(':')
    if (i < 0) continue
    const clave = l.slice(0, i).split(';')[0].toUpperCase(), valor = l.slice(i + 1)
    if (clave === 'DTSTART') ev.desde = fecha8(valor) ?? undefined
    else if (clave === 'DTEND') ev.hasta = fecha8(valor) ?? undefined
    else if (clave === 'SUMMARY') ev.titulo = limpiar(valor)
    else if (clave === 'UID') ev.uid = valor.trim()
    else if (clave === 'STATUS' && /CANCELLED/i.test(valor)) ev.cancelado = true
    if (eventos.length >= 2000) break
  }
  return eventos
}

const esc = (t: string) => t.replace(/[\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n')
const sinGuiones = (d: string) => d.replaceAll('-', '')

export function armarIcal(nombre: string, eventos: { starts_on: string; ends_on: string; summary: string; uid: string }[]) {
  const ahora = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const cuerpo = eventos.map((e) => [
    'BEGIN:VEVENT', `UID:${e.uid}@anda`, `DTSTAMP:${ahora}`, `DTSTART;VALUE=DATE:${sinGuiones(e.starts_on)}`,
    `DTEND;VALUE=DATE:${sinGuiones(e.ends_on)}`, `SUMMARY:${esc(e.summary)}`, 'END:VEVENT',
  ].join('\r\n'))
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RentalMundo//Calendario//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(nombre)}`, ...cuerpo, 'END:VCALENDAR', ''].join('\r\n')
}
