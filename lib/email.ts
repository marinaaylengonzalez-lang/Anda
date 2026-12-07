// Solo servidor: usa RESEND_API_KEY (nunca con prefijo NEXT_PUBLIC_). Sin clave, no envía y no rompe nada.
import { ars, desglose } from './formato'
import { traductor, type Idioma } from './idioma-textos'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const SITIO = () => process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
const valido = (e: unknown): e is string => typeof e === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 160

type Mail = { para: string; asunto: string; titulo: string; lineas: string[]; boton?: { texto: string; url: string }; responderA?: string | null }

/** Envía un email simple con la marca de RentalMundo. Nunca lanza error: un email que falla no puede trabar una reserva. */
export async function enviarEmail(m: Mail) {
  const clave = process.env.RESEND_API_KEY
  if (!clave || !valido(m.para)) return false
  const html = `<!doctype html><html><body style="margin:0;background:#F5F9FC;font-family:Arial,Helvetica,sans-serif;color:#183247">
<div style="max-width:560px;margin:0 auto;padding:28px 20px">
<p style="margin:0 0 18px"><img src="${esc(SITIO())}/logo.png" alt="RentalMundo" width="180" height="48" style="display:block;border:0"></p>
<div style="background:#fff;border-radius:16px;padding:24px;border:1px solid #D9E6F0">
<h1 style="font-size:20px;margin:0 0 14px;color:#073B68">${esc(m.titulo)}</h1>
${m.lineas.map((l) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.5">${esc(l)}</p>`).join('')}
${m.boton ? `<p style="margin:20px 0 0"><a href="${esc(m.boton.url)}" style="display:inline-block;background:#FF8A00;color:#073B68;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">${esc(m.boton.texto)}</a></p>` : ''}
</div>
<p style="font-size:12px;color:#4F6275;margin:16px 0 0">RentalMundo · Viajes, estadías y experiencias. Sin comisiones por reserva.</p>
</div></body></html>`
  const texto = [m.titulo, '', ...m.lineas, ...(m.boton ? ['', `${m.boton.texto}: ${m.boton.url}`] : [])].join('\n')
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'RentalMundo <onboarding@resend.dev>',
        to: [m.para], subject: m.asunto, html, text: texto,
        ...(valido(m.responderA) ? { reply_to: m.responderA } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) console.error('Email no enviado', r.status, await r.text().catch(() => ''))
    return r.ok
  } catch (e) {
    console.error('Email no enviado', e)
    return false
  }
}

type Aviso = {
  code: string; viajero: string; email: string; telefono: string | null; alojamiento: string; slug: string; email_alojamiento: string | null
  avisar_a: string | null; habitacion: string | null; check_in: string; check_out: string; adultos: number; ninos: number
  total: number | null; limpieza: number | null; iva: number | null; iva_modo: string | null; notas: string | null
}

const fechaEn = (l: Idioma, d: string) => new Intl.DateTimeFormat(l === 'en' ? 'en-US' : l === 'pt' ? 'pt-BR' : 'es-AR', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))
const noches = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

/** Solicitud nueva: un email al viajero (en su idioma) y otro al alojamiento (en castellano). */
export async function avisarSolicitud(a: Aviso, l: Idioma) {
  const t = traductor(l)
  const n = noches(a.check_in, a.check_out)
  const personas = a.adultos + a.ninos
  const precio = a.total != null ? [`${t({ es: 'Total', en: 'Total', pt: 'Total' })}: ${ars(a.total)}`, ...(desglose(a.total, a.limpieza, a.iva, a.iva_modo) ?? [])].join(' · ') : null
  const estadia = `${fechaEn(l, a.check_in)} → ${fechaEn(l, a.check_out)} · ${n} ${t({ es: 'noches', en: 'nights', pt: 'noites' })} · ${personas} ${t({ es: 'personas', en: 'guests', pt: 'pessoas' })}`

  await Promise.all([
    enviarEmail({
      para: a.email,
      asunto: t({ es: `Recibimos tu solicitud ${a.code} · ${a.alojamiento}`, en: `We got your request ${a.code} · ${a.alojamiento}`, pt: `Recebemos seu pedido ${a.code} · ${a.alojamiento}` }),
      titulo: t({ es: `Hola ${a.viajero.split(' ')[0]}, tu solicitud está enviada`, en: `Hi ${a.viajero.split(' ')[0]}, your request was sent`, pt: `Olá ${a.viajero.split(' ')[0]}, seu pedido foi enviado` }),
      lineas: [
        `${a.alojamiento}${a.habitacion ? ` · ${a.habitacion}` : ''}`, estadia, ...(precio ? [precio] : []),
        t({ es: `Tu código es ${a.code}. El alojamiento la tiene que confirmar y te va a llegar otro email cuando lo haga.`, en: `Your code is ${a.code}. The host has to confirm it; you’ll get another email when they do.`, pt: `Seu código é ${a.code}. A hospedagem precisa confirmar e você vai receber outro e-mail quando isso acontecer.` }),
        t({ es: 'Todavía no pagaste nada: el alojamiento te va a indicar cómo hacer la seña.', en: 'You haven’t paid anything yet: the host will tell you how to pay the deposit.', pt: 'Você ainda não pagou nada: a hospedagem vai indicar como pagar o sinal.' }),
      ],
      boton: { texto: t({ es: 'Seguir mi reserva', en: 'Track my booking', pt: 'Acompanhar minha reserva' }), url: `${SITIO()}/mi-reserva` },
      responderA: a.email_alojamiento,
    }),
    a.avisar_a ? enviarEmail({
      para: a.avisar_a,
      asunto: `Nueva solicitud de reserva ${a.code} · ${a.viajero}`,
      titulo: `Tenés una solicitud nueva en ${a.alojamiento}`,
      lineas: [
        `${a.viajero}${a.habitacion ? ` · ${a.habitacion}` : ''}`, `${fechaEn('es', a.check_in)} → ${fechaEn('es', a.check_out)} · ${n} noches · ${personas} personas`, ...(precio ? [precio] : []),
        [a.telefono && `Teléfono: ${a.telefono}`, `Email: ${a.email}`].filter(Boolean).join(' · '),
        ...(a.notas ? [`Comentario: ${a.notas}`] : []),
        ...(l !== 'es' ? [`Escribió en ${l === 'en' ? 'inglés' : 'portugués'}: puede ser un turista extranjero.`] : []),
        'Confirmala o rechazala desde tu panel. Cuanto antes respondas, más chances de que se concrete.',
      ],
      boton: { texto: 'Ver la solicitud', url: `${SITIO()}/business/reservas?ver=pendientes` },
      responderA: a.email,
    }) : Promise.resolve(false),
  ])
}

type Confirmada = {
  code: string; check_in: string; check_out: string; adults: number; children: number; total_ars: number | null; lang: Idioma
  guests: { full_name: string; email: string | null } | null; rooms: { type_name: string } | null
}
type Alojamiento = { name: string; address: string | null; city: string | null; check_in_time: string | null; whatsapp: string | null; email: string | null }

/** Reserva confirmada por el alojamiento: email al viajero con lo que necesita para llegar. */
export async function avisarConfirmacion(r: Confirmada, e: Alojamiento) {
  if (!r.guests?.email) return false
  const t = traductor(r.lang)
  const donde = [e.address, e.city].filter(Boolean).join(', ')
  return enviarEmail({
    para: r.guests.email,
    asunto: t({ es: `¡Reserva confirmada en ${e.name}! · ${r.code}`, en: `Booking confirmed at ${e.name} · ${r.code}`, pt: `Reserva confirmada em ${e.name} · ${r.code}` }),
    titulo: t({ es: `${r.guests.full_name.split(' ')[0]}, ¡te esperamos!`, en: `${r.guests.full_name.split(' ')[0]}, see you soon!`, pt: `${r.guests.full_name.split(' ')[0]}, esperamos você!` }),
    lineas: [
      t({ es: `${e.name} confirmó tu reserva ${r.code}.`, en: `${e.name} confirmed your booking ${r.code}.`, pt: `${e.name} confirmou sua reserva ${r.code}.` }),
      `${r.rooms?.type_name ?? ''} · ${fechaEn(r.lang, r.check_in)} → ${fechaEn(r.lang, r.check_out)} · ${r.adults + r.children} ${t({ es: 'personas', en: 'guests', pt: 'pessoas' })}`,
      ...(r.total_ars != null ? [`${t({ es: 'Total', en: 'Total', pt: 'Total' })}: ${ars(r.total_ars)}`] : []),
      ...(e.check_in_time ? [t({ es: `Podés entrar desde las ${e.check_in_time.slice(0, 5)}.`, en: `Check-in from ${e.check_in_time.slice(0, 5)}.`, pt: `Check-in a partir das ${e.check_in_time.slice(0, 5)}.` })] : []),
      ...(donde ? [t({ es: `Dirección: ${donde}`, en: `Address: ${donde}`, pt: `Endereço: ${donde}` })] : []),
      ...(e.whatsapp ? [t({ es: `WhatsApp del alojamiento: +${e.whatsapp.replace(/\D/g, '')}`, en: `Host WhatsApp: +${e.whatsapp.replace(/\D/g, '')}`, pt: `WhatsApp da hospedagem: +${e.whatsapp.replace(/\D/g, '')}` })] : []),
    ],
    boton: { texto: t({ es: 'Ver mi reserva', en: 'View my booking', pt: 'Ver minha reserva' }), url: `${SITIO()}/mi-reserva` },
    responderA: e.email,
  })
}

/** El alojamiento aceptó la solicitud y pide la seña: el viajero la paga desde "Seguí tu reserva". */
export async function avisarSena(r: Confirmada, e: { name: string; email: string | null }, monto: number, titular: string) {
  if (!r.guests?.email) return false
  const t = traductor(r.lang)
  return enviarEmail({
    para: r.guests.email,
    asunto: t({ es: `${e.name} aceptó tu reserva: falta la seña · ${r.code}`, en: `${e.name} accepted your booking: deposit pending · ${r.code}`, pt: `${e.name} aceitou sua reserva: falta o sinal · ${r.code}` }),
    titulo: t({ es: `${r.guests.full_name.split(' ')[0]}, ¡tu lugar te espera!`, en: `${r.guests.full_name.split(' ')[0]}, your place is waiting!`, pt: `${r.guests.full_name.split(' ')[0]}, seu lugar está esperando!` }),
    lineas: [
      t({ es: `${e.name} aceptó tu reserva ${r.code}. Para confirmarla, pagá la seña de ${ars(monto)} con Mercado Pago.`, en: `${e.name} accepted your booking ${r.code}. To confirm it, pay the ${ars(monto)} deposit with Mercado Pago.`, pt: `${e.name} aceitou sua reserva ${r.code}. Para confirmar, pague o sinal de ${ars(monto)} com Mercado Pago.` }),
      `${r.rooms?.type_name ?? ''} · ${fechaEn(r.lang, r.check_in)} → ${fechaEn(r.lang, r.check_out)}`,
      t({ es: `El pago va directo al alojamiento (cuenta de Mercado Pago de ${titular}). RentalMundo no cobra ni retiene tu dinero.`, en: `The payment goes straight to the host (Mercado Pago account of ${titular}). RentalMundo never collects or holds your money.`, pt: `O pagamento vai direto para a hospedagem (conta do Mercado Pago de ${titular}). O RentalMundo não cobra nem retém seu dinheiro.` }),
      t({ es: 'Para entrar vas a necesitar el código de reserva y el email con el que reservaste.', en: 'You’ll need your booking code and the email you booked with.', pt: 'Você vai precisar do código da reserva e do e-mail usado.' }),
    ],
    boton: { texto: t({ es: 'Pagar la seña', en: 'Pay the deposit', pt: 'Pagar o sinal' }), url: `${SITIO()}/mi-reserva?c=${r.code}` },
    responderA: e.email,
  })
}
