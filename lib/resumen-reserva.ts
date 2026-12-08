// Resumen de una reserva para el viajero: lo usan la pantalla de la reserva, "Seguí tu reserva" y los emails.
// Módulo puro (sirve en servidor y navegador).
import { desglose, dinero, noches } from './formato'
import { traductor, type Idioma } from './idioma-textos'

export type ResumenReserva = {
  code: string; status: string; moneda?: string; check_in: string; check_out: string; adults: number; children: number
  total: number | null; room: string; tarifa: string | null
  limpieza: number | null; iva: number | null; iva_modo: string | null
  viajero: string; alojamiento: string; slug: string; foto: string | null
  direccion: string | null; lat: number | null; lng: number | null
  entrada_desde: string | null; salida_hasta: string | null
  whatsapp: string | null; titular: string | null; sena: number | null
}

/** Etapa de la reserva vista por el viajero. */
export const etapa = (s: string) =>
  s === 'pendiente' ? 'solicitud' : s === 'sena_pendiente' ? 'sena' : s === 'cancelada' ? 'cancelada' : 'confirmada'

const fechaEn = (l: Idioma, d: string) =>
  new Intl.DateTimeFormat(l === 'en' ? 'en-US' : l === 'pt' ? 'pt-BR' : 'es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))

/** Filas del resumen: [dato, valor] ya traducidas. */
export function filasReserva(r: ResumenReserva, l: Idioma): [string, string][] {
  const t = traductor(l)
  const n = noches(r.check_in, r.check_out)
  const personas = r.adults + r.children
  const d = r.total != null ? desglose(r.total, r.limpieza, r.iva, r.iva_modo, r.moneda) : null
  const ars = (n: number) => dinero(n, r.moneda)
  return [
    [t({ es: 'Código de reserva', en: 'Booking code', pt: 'Código da reserva' }), r.code],
    [t({ es: 'Habitación', en: 'Room', pt: 'Quarto' }), r.room],
    [t({ es: 'Entrada', en: 'Check-in', pt: 'Entrada' }), fechaEn(l, r.check_in) + (r.entrada_desde ? ` · ${t({ es: 'desde las', en: 'from', pt: 'a partir das' })} ${r.entrada_desde}` : '')],
    [t({ es: 'Salida', en: 'Check-out', pt: 'Saída' }), fechaEn(l, r.check_out) + (r.salida_hasta ? ` · ${t({ es: 'hasta las', en: 'until', pt: 'até as' })} ${r.salida_hasta}` : '')],
    [t({ es: 'Estadía', en: 'Stay', pt: 'Estadia' }), `${n} ${n === 1 ? t({ es: 'noche', en: 'night', pt: 'noite' }) : t({ es: 'noches', en: 'nights', pt: 'noites' })} · ${personas} ${personas === 1 ? t({ es: 'persona', en: 'guest', pt: 'pessoa' }) : t({ es: 'personas', en: 'guests', pt: 'pessoas' })}`],
    ...(r.tarifa ? [[t({ es: 'Tarifa', en: 'Rate', pt: 'Tarifa' }), r.tarifa] as [string, string]] : []),
    ...(r.total != null ? [[t({ es: 'Total', en: 'Total', pt: 'Total' }), ars(r.total) + (d ? ` (${d.join(' · ')})` : '')] as [string, string]] : []),
    ...(r.sena != null ? [[t({ es: 'Seña para confirmar', en: 'Deposit to confirm', pt: 'Sinal para confirmar' }), ars(r.sena)] as [string, string]] : []),
    ...(r.direccion ? [[t({ es: 'Dirección', en: 'Address', pt: 'Endereço' }), r.direccion] as [string, string]] : []),
  ]
}

/** Enlace a Google Maps del alojamiento (por coordenadas, o por dirección si no hay). */
export const comoLlegar = (r: ResumenReserva) =>
  r.lat != null && r.lng != null ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`
    : r.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.alojamiento}, ${r.direccion}`)}` : null

/** Título y explicación de cada etapa, para la pantalla y el email. */
export function textosEtapa(r: ResumenReserva, l: Idioma) {
  const t = traductor(l)
  const nombre = r.viajero.split(' ')[0]
  switch (etapa(r.status)) {
    case 'solicitud': return {
      titulo: t({ es: `¡Listo, ${nombre}! Tu solicitud está enviada`, en: `Done, ${nombre}! Your request was sent`, pt: `Pronto, ${nombre}! Seu pedido foi enviado` }),
      texto: t({ es: `${r.alojamiento} tiene que confirmarla. Te avisamos por email apenas lo haga. Todavía no pagaste nada.`, en: `${r.alojamiento} has to confirm it. We’ll email you as soon as they do. You haven’t paid anything yet.`, pt: `${r.alojamiento} precisa confirmar. Avisamos por e-mail assim que confirmar. Você ainda não pagou nada.` }),
    }
    case 'sena': return {
      titulo: t({ es: `${nombre}, ¡tu lugar te espera!`, en: `${nombre}, your place is waiting!`, pt: `${nombre}, seu lugar está esperando!` }),
      texto: t({ es: `${r.alojamiento} aceptó tu reserva. Para confirmarla, pagá la seña con Mercado Pago: el pago va directo al alojamiento${r.titular ? ` (cuenta de ${r.titular})` : ''}.`, en: `${r.alojamiento} accepted your booking. To confirm it, pay the deposit with Mercado Pago: the payment goes straight to the host${r.titular ? ` (account of ${r.titular})` : ''}.`, pt: `${r.alojamiento} aceitou sua reserva. Para confirmar, pague o sinal com Mercado Pago: o pagamento vai direto para a hospedagem${r.titular ? ` (conta de ${r.titular})` : ''}.` }),
    }
    case 'cancelada': return {
      titulo: t({ es: 'Esta reserva está cancelada', en: 'This booking was cancelled', pt: 'Esta reserva foi cancelada' }),
      texto: t({ es: 'Si creés que es un error, escribile al alojamiento.', en: 'If you think this is a mistake, message the host.', pt: 'Se achar que é um erro, fale com a hospedagem.' }),
    }
    default: return {
      titulo: t({ es: `¡Reserva confirmada, ${nombre}!`, en: `Booking confirmed, ${nombre}!`, pt: `Reserva confirmada, ${nombre}!` }),
      texto: t({ es: `${r.alojamiento} te espera. Guardá este resumen: tiene todo lo que necesitás para llegar.`, en: `${r.alojamiento} is expecting you. Keep this summary: it has everything you need to get there.`, pt: `${r.alojamiento} espera você. Guarde este resumo: tem tudo o que você precisa para chegar.` }),
    }
  }
}

/** Cookie privada con el código y el email de la última reserva hecha en este navegador. */
export const COOKIE_RESERVA = 'rm_reserva'
