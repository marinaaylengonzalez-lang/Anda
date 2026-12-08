const ZONA = 'America/Argentina/Buenos_Aires'

const fmtArs = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
const fmtFecha = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fmtFechaLarga = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export const ars = (n: number | string | null | undefined) => (n == null || n === '' ? '—' : fmtArs.format(Number(n)))
/** Moneda del alojamiento: sale del país (Argentina en pesos, Brasil en reales). */
export type Moneda = 'ARS' | 'BRL'
const fmtBrl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const dinero = (n: number | string | null | undefined, m?: string | null) =>
  n == null || n === '' ? '—' : m === 'BRL' ? fmtBrl.format(Number(n)) : fmtArs.format(Number(n))
/** Formateador con la moneda de un alojamiento: plata('BRL')(150) → R$ 150 */
export const plata = (m?: string | null) => (n: number | string | null | undefined) => dinero(n, m)
export const usd = (n: number | string) => (Number(n) === 0 ? 'Gratis' : `USD ${Number(n).toLocaleString('es-AR')}`)
/** Convierte USD a pesos con la cotización cargada, redondeado a centenas. */
export const enPesos = (usdMonto: number | string, cambio: number | null | undefined) =>
  cambio ? ars(Math.round((Number(usdMonto) * cambio) / 100) * 100) : null

/** Fechas tipo date (YYYY-MM-DD) se muestran sin correrse de día. */
export const fecha = (d: string) => fmtFecha.format(new Date(d + 'T00:00:00Z'))
export const fechaLarga = (d: string) => fmtFechaLarga.format(new Date(d + 'T00:00:00Z'))

/** Hoy en Argentina, como YYYY-MM-DD. */
export const hoyAR = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date())

export const sumarDias = (d: string, n: number) => {
  const f = new Date(d + 'T00:00:00Z')
  f.setUTCDate(f.getUTCDate() + n)
  return f.toISOString().slice(0, 10)
}

export const noches = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta + 'T00:00:00Z') - Date.parse(desde + 'T00:00:00Z')) / 864e5)

export const esFecha = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v))

/** Lee un campo de texto de un formulario, recortado y con largo máximo. */
export const campo = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? '').trim().slice(0, max)

export const ESTADOS: Record<string, string> = {
  pendiente: 'Pendiente',
  sena_pendiente: 'Seña pendiente',
  confirmada: 'Confirmada',
  parcialmente_pagada: 'Parcialmente pagada',
  pagada: 'Pagada',
  check_in: 'Check-in realizado',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
}

/** Arma el enlace oficial de WhatsApp con el mensaje precargado. */
export const enlaceWhatsApp = (numero: string, texto: string) =>
  `https://wa.me/${numero.replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`

export const estrellas = (n: number) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n))

/** Desglose de una reserva para la factura: alojamiento, limpieza e IVA según cómo publica sus precios el alojamiento. */
export function desglose(total: number | null, limpieza: number | null, iva: number | null, modo: string | null, m?: string | null) {
  const ars = plata(m)
  if (total == null || !modo) return null
  const l = Number(limpieza ?? 0), i = Number(iva ?? 0), t = Number(total)
  const aloj = t - l - (modo === 'mas_iva' ? i : 0)
  const partes = [`Alojamiento ${ars(aloj)}`]
  if (l > 0) partes.push(`Limpieza ${ars(l)}`)
  if (modo === 'mas_iva') partes.push(`IVA 21 % ${ars(i)}`)
  else if (modo === 'incluido' && i > 0) partes.push(`IVA incluido ${ars(i)}`)
  else if (modo === 'no_aplica') partes.push('Sin IVA')
  return partes
}

/** Robots y vistas previas de enlaces: no cuentan como visitas reales. */
export const esBot = (ua: string | null) => !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless/i.test(ua)
