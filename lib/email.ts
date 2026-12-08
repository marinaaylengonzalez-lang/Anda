// Solo servidor: usa RESEND_API_KEY (nunca con prefijo NEXT_PUBLIC_). Sin clave, no envía y no rompe nada.
import { ars, desglose, dinero, noches } from './formato'
import { traductor, type Idioma } from './idioma-textos'
import { comoLlegar, etapa, filasReserva, textosEtapa, type ResumenReserva } from './resumen-reserva'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const SITIO = () => process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
const valido = (e: unknown): e is string => typeof e === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 160

type Boton = { texto: string; url: string; color?: string }
type Mail = {
  para: string; asunto: string; titulo: string; lineas: string[]; boton?: Boton; boton2?: Boton; responderA?: string | null
  /** Foto grande arriba (portada del alojamiento) */
  foto?: string | null
  /** Franja de color con el estado y un dato destacado (ej.: código de reserva) */
  banda?: { texto: string; dato?: string; color: string }
  /** Tabla de resumen [dato, valor] */
  filas?: [string, string][]
}

const btn = (b: Boton) => `<a href="${esc(b.url)}" style="display:inline-block;background:${b.color ?? '#FF8A00'};color:${b.color ? '#ffffff' : '#073B68'};text-decoration:none;font-weight:700;padding:13px 22px;border-radius:12px;margin:0 8px 8px 0">${esc(b.texto)}</a>`

/** Envía un email con la marca de RentalMundo. Nunca lanza error: un email que falla no puede trabar una reserva. */
export async function enviarEmail(m: Mail) {
  const clave = process.env.RESEND_API_KEY
  if (!clave || !valido(m.para)) return false
  const foto = m.foto && /^https:\/\//.test(m.foto) ? m.foto : null
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#F5F9FC;font-family:Arial,Helvetica,sans-serif;color:#183247">
<div style="max-width:560px;margin:0 auto;padding:28px 16px">
<p style="margin:0 0 18px"><img src="${esc(SITIO())}/logo.png" alt="RentalMundo" width="180" height="44" style="display:block;border:0"></p>
<div style="background:#fff;border-radius:18px;border:1px solid #D9E6F0;overflow:hidden">
${foto ? `<img src="${esc(foto)}" alt="" width="560" style="display:block;width:100%;height:auto;max-height:260px;object-fit:cover;border:0">` : ''}
${m.banda ? `<div style="background:${m.banda.color};color:#fff;padding:14px 24px;font-weight:700;font-size:15px">${esc(m.banda.texto)}${m.banda.dato ? `<span style="float:right;font-family:'Courier New',monospace;letter-spacing:2px;font-size:17px">${esc(m.banda.dato)}</span>` : ''}</div>` : ''}
<div style="padding:24px">
<h1 style="font-size:22px;line-height:1.3;margin:0 0 14px;color:#073B68">${esc(m.titulo)}</h1>
${m.lineas.map((l) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.55">${esc(l)}</p>`).join('')}
${m.filas?.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0 6px;font-size:14px">${m.filas.map(([k, v]) => `<tr><td style="padding:9px 12px 9px 0;border-top:1px solid #E6EEF5;color:#4F6275;vertical-align:top;width:38%">${esc(k)}</td><td style="padding:9px 0;border-top:1px solid #E6EEF5;font-weight:700;color:#183247">${esc(v)}</td></tr>`).join('')}</table>` : ''}
${m.boton || m.boton2 ? `<p style="margin:20px 0 0">${m.boton ? btn(m.boton) : ''}${m.boton2 ? btn(m.boton2) : ''}</p>` : ''}
</div></div>
<p style="font-size:12px;color:#4F6275;margin:16px 0 0;line-height:1.5">RentalMundo · Viajes, estadías y experiencias. Sin comisiones por reserva.</p>
</div></body></html>`
  const texto = [m.titulo, '', ...m.lineas, ...(m.filas ?? []).map(([k, v]) => `${k}: ${v}`), ...[m.boton, m.boton2].filter((b): b is Boton => !!b).flatMap((b) => ['', `${b.texto}: ${b.url}`])].join('\n')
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
  code: string; estado: string; moneda?: string; viajero: string; email: string; telefono: string | null; alojamiento: string; avisar_a: string | null
  habitacion: string | null; check_in: string; check_out: string; adultos: number; ninos: number
  total: number | null; limpieza: number | null; iva: number | null; iva_modo: string | null; tarifa: string | null; notas: string | null
}

const fechaCorta = (d: string) => new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))

/** Reserva nueva: aviso al alojamiento, en castellano, con lo que tiene que hacer según cómo recibe reservas. */
export async function avisarAlojamiento(a: Aviso) {
  if (!a.avisar_a) return false
  const n = noches(a.check_in, a.check_out)
  const confirmada = a.estado !== 'pendiente'
  const d = a.total != null ? desglose(a.total, a.limpieza, a.iva, a.iva_modo, a.moneda) : null
  return enviarEmail({
    para: a.avisar_a,
    asunto: `${confirmada ? 'Reserva nueva confirmada' : 'Nueva solicitud de reserva'} ${a.code} · ${a.viajero}`,
    titulo: confirmada ? `Entró una reserva en ${a.alojamiento}` : `Tenés una solicitud nueva en ${a.alojamiento}`,
    banda: { texto: confirmada ? (a.estado === 'sena_pendiente' ? 'Aceptada sola · esperando la seña' : 'Confirmada sola') : 'Para confirmar', dato: a.code, color: confirmada ? '#1B7F4B' : '#C26A00' },
    lineas: confirmada
      ? [a.estado === 'sena_pendiente' ? 'Se aceptó sola porque tenés activada la confirmación automática. Al viajero le llegó el enlace para pagar la seña; cuando la pague, la reserva pasa a confirmada.' : 'Se confirmó sola porque tenés activada la confirmación automática. Al viajero ya le llegó el email con el resumen.']
      : ['Confirmala o rechazala desde tu panel. Cuanto antes respondas, más chances de que se concrete.'],
    filas: [
      ['Huésped', a.viajero], ['Habitación', a.habitacion ?? '—'],
      ['Fechas', `${fechaCorta(a.check_in)} → ${fechaCorta(a.check_out)} · ${n} ${n === 1 ? 'noche' : 'noches'}`],
      ['Personas', `${a.adultos} ${a.adultos === 1 ? 'adulto' : 'adultos'}${a.ninos ? ` y ${a.ninos} ${a.ninos === 1 ? 'niño' : 'niños'}` : ''}`],
      ...(a.tarifa ? [['Tarifa', a.tarifa] as [string, string]] : []),
      ...(a.total != null ? [['Total', dinero(a.total, a.moneda) + (d ? ` (${d.join(' · ')})` : '')] as [string, string]] : []),
      ...(a.telefono ? [['Teléfono', a.telefono] as [string, string]] : []), ['Email', a.email],
      ...(a.notas ? [['Comentario', a.notas] as [string, string]] : []),
    ],
    boton: { texto: confirmada ? 'Ver la reserva' : 'Confirmar o rechazar', url: `${SITIO()}/business/reservas?ver=${confirmada ? 'proximas' : 'pendientes'}` },
    responderA: a.email,
  })
}

/** Email al viajero con el resumen de su reserva, según la etapa: solicitud enviada, falta la seña o confirmada. */
export async function avisarViajero(r: ResumenReserva, para: string, l: Idioma, responderA?: string | null) {
  const t = traductor(l)
  const e = etapa(r.status)
  if (e === 'cancelada') return false
  const { titulo, texto } = textosEtapa(r, l)
  const mapa = comoLlegar(r)
  const asunto = e === 'confirmada'
    ? t({ es: `¡Reserva confirmada en ${r.alojamiento}! · ${r.code}`, en: `Booking confirmed at ${r.alojamiento} · ${r.code}`, pt: `Reserva confirmada em ${r.alojamiento} · ${r.code}` })
    : e === 'sena' ? t({ es: `${r.alojamiento} aceptó tu reserva: falta la seña · ${r.code}`, en: `${r.alojamiento} accepted your booking: deposit pending · ${r.code}`, pt: `${r.alojamiento} aceitou sua reserva: falta o sinal · ${r.code}` })
      : t({ es: `Recibimos tu solicitud ${r.code} · ${r.alojamiento}`, en: `We got your request ${r.code} · ${r.alojamiento}`, pt: `Recebemos seu pedido ${r.code} · ${r.alojamiento}` })
  return enviarEmail({
    para, asunto, titulo, foto: r.foto,
    banda: {
      texto: e === 'confirmada' ? t({ es: '✓ Confirmada', en: '✓ Confirmed', pt: '✓ Confirmada' }) : e === 'sena' ? t({ es: 'Falta la seña', en: 'Deposit pending', pt: 'Falta o sinal' }) : t({ es: 'Esperando confirmación', en: 'Awaiting confirmation', pt: 'Aguardando confirmação' }),
      dato: r.code, color: e === 'confirmada' ? '#1B7F4B' : e === 'sena' ? '#C26A00' : '#105A99',
    },
    lineas: [
      texto,
      ...(e === 'confirmada' ? [t({ es: 'Al llegar, decí tu nombre o mostrá este código.', en: 'When you arrive, give your name or show this code.', pt: 'Ao chegar, diga seu nome ou mostre este código.' })] : []),
    ],
    filas: [[t({ es: 'Alojamiento', en: 'Property', pt: 'Hospedagem' }), r.alojamiento], ...filasReserva(r, l)],
    boton: e === 'sena'
      ? { texto: t({ es: 'Pagar la seña', en: 'Pay the deposit', pt: 'Pagar o sinal' }), url: `${SITIO()}/mi-reserva?c=${r.code}` }
      : { texto: t({ es: 'Ver mi reserva', en: 'View my booking', pt: 'Ver minha reserva' }), url: `${SITIO()}/mi-reserva?c=${r.code}` },
    boton2: r.whatsapp
      ? { texto: t({ es: 'Escribir al alojamiento', en: 'Message the host', pt: 'Falar com a hospedagem' }), url: `https://wa.me/${r.whatsapp.replace(/\D/g, '')}`, color: '#1B7F4B' }
      : mapa ? { texto: t({ es: 'Cómo llegar', en: 'Directions', pt: 'Como chegar' }), url: mapa, color: '#105A99' } : undefined,
    responderA,
  })
}
