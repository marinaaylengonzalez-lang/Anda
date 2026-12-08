// Asistente con IA: recibe lo que dijo el dueño, consulta a DeepSeek y guarda en el borrador lo que la IA propone.
// La clave de DeepSeek (DEEPSEEK_API_KEY) vive solo en el servidor. Nada se publica desde acá.
import { NextResponse } from 'next/server'
import { contextoNegocio } from '@/lib/negocio'
import { getProvincias, getTipos } from '@/lib/datos'
import { idioma } from '@/lib/idioma'
import { aplicar, herramientas, instrucciones, progreso, vacio, type Datos } from '@/lib/asistente'

export const maxDuration = 60

const LIMITE = Number(process.env.ASISTENTE_LIMITE_DIARIO ?? 150000) // tokens por persona por día
type Msj = { role: 'user' | 'assistant' | 'tool'; content: string | null; tool_calls?: { id: string; type: string; function: { name: string; arguments: string } }[]; tool_call_id?: string }

/** Deja los últimos mensajes, empezando siempre por uno del dueño (para no cortar una llamada a herramienta a la mitad). */
function recortar(m: Msj[], max = 40) {
  if (m.length <= max) return m
  const resto = m.slice(-max)
  const i = resto.findIndex((x) => x.role === 'user')
  return i < 0 ? [] : resto.slice(i)
}

export async function POST(req: Request) {
  if (!process.env.DEEPSEEK_API_KEY) return NextResponse.json({ error: 'El asistente todavía no está configurado.' }, { status: 503 })
  const { sb, user, est, rol } = await contextoNegocio()
  if (est && rol !== 'owner' && rol !== 'admin') return NextResponse.json({ error: 'Solo quien administra el alojamiento puede usar el asistente.' }, { status: 403 })

  let body: { texto?: unknown; nueva?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 }) }
  const texto = typeof body.texto === 'string' ? body.texto.trim().slice(0, 1500) : ''

  // Tope diario por persona
  const desde = new Date(Date.now() - 864e5).toISOString()
  const { data: uso } = await sb.from('asistente_uso').select('tokens').eq('user_id', user.id).gte('creado', desde)
  if ((uso ?? []).reduce((n, r) => n + r.tokens, 0) >= LIMITE) return NextResponse.json({ error: 'Llegaste al uso diario del asistente. Mañana seguimos; lo que dijiste quedó guardado.' }, { status: 429 })

  const [tipos, provincias, l] = await Promise.all([getTipos(sb), getProvincias(sb), idioma()])
  const ctx = { tipos, provincias }

  // Conversación abierta de este alojamiento (o del alta nueva): se retoma si se cortó
  let q = sb.from('asistente_sesiones').select('id, mensajes, datos').eq('user_id', user.id).eq('estado', 'abierta')
  q = est ? q.eq('establishment_id', est.id) : q.is('establishment_id', null)
  const { data: abierta } = await q.order('updated_at', { ascending: false }).limit(1).maybeSingle()
  if (abierta && body.nueva === true) await sb.from('asistente_sesiones').update({ estado: 'terminada' }).eq('id', abierta.id)
  let sesion = body.nueva === true ? null : abierta

  if (!sesion) {
    const datos = vacio()
    if (est) { // lo que ya está cargado arranca como confirmado
      const { data: e } = await sb.from('establishments').select('name, type_code, province_id, city, address, description, amenities, whatsapp, check_in_time, check_out_time, cancel_policy').eq('id', est.id).single()
      for (const [k, v] of Object.entries(e ?? {})) {
        if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue
        ;(datos.valores as Record<string, unknown>)[k] = typeof v === 'string' && /^\d{2}:\d{2}:\d{2}$/.test(v) ? v.slice(0, 5) : v
        datos.estados[k] = 'confirmado'
      }
    }
    const { data, error } = await sb.from('asistente_sesiones').insert({ establishment_id: est?.id ?? null, datos }).select('id, mensajes, datos').single()
    if (error) return NextResponse.json({ error: 'No pudimos empezar la conversación.' }, { status: 500 })
    sesion = data
  }
  const datos = { ...vacio(), ...(sesion.datos as Datos) }
  const mensajes = (sesion.mensajes as Msj[]) ?? []
  mensajes.push({ role: 'user', content: texto || (l === 'pt' ? 'Olá, quero cadastrar minha hospedagem.' : 'Hola, quiero cargar mi alojamiento.') })

  let respuesta = ''
  let tokens = 0
  for (let vuelta = 0; vuelta < 4 && !respuesta; vuelta++) {
    const r = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL ?? 'deepseek-flash',
        thinking: { type: 'disabled' }, temperature: 0.3, max_tokens: 1200,
        messages: [{ role: 'system', content: instrucciones(datos, ctx, l === 'pt', est?.moneda ?? (provincias.find((p) => p.id === datos.valores.province_id)?.pais === 'BR' ? 'BRL' : 'ARS')) }, ...recortar(mensajes)],
        tools: herramientas(ctx),
      }),
      signal: AbortSignal.timeout(45000),
    }).catch(() => null)
    if (!r?.ok) { console.error('asistente: DeepSeek respondió', r?.status, await r?.text().catch(() => '')); break }
    const j = await r.json()
    tokens += j.usage?.total_tokens ?? 0
    const m = j.choices?.[0]?.message
    if (!m) break
    if (m.tool_calls?.length) {
      mensajes.push({ role: 'assistant', content: m.content ?? null, tool_calls: m.tool_calls })
      for (const t of m.tool_calls) {
        let avisos: string[]
        try { avisos = t.function?.name === 'guardar_datos' ? aplicar(datos, JSON.parse(t.function.arguments || '{}'), ctx) : ['Herramienta desconocida.'] }
        catch { avisos = ['No se pudo leer lo que mandaste; probá de nuevo.'] }
        const p = progreso(datos)
        mensajes.push({ role: 'tool', tool_call_id: t.id, content: JSON.stringify({ guardado: avisos.length === 0, avisos, avance: p.porcentaje, faltan: p.faltan }) })
      }
    } else {
      respuesta = String(m.content ?? '').replace(/[*#_`>]/g, '').trim().slice(0, 2000)
    }
  }
  if (!respuesta) respuesta = l === 'pt' ? 'Desculpe, tive um problema. Pode repetir?' : 'Perdón, tuve un problema. ¿Me lo repetís?'
  mensajes.push({ role: 'assistant', content: respuesta })

  await Promise.all([
    sb.from('asistente_sesiones').update({ mensajes: recortar(mensajes, 60), datos }).eq('id', sesion.id),
    tokens ? sb.from('asistente_uso').insert({ tokens: Math.min(tokens, 1000000) }) : null,
  ])
  return NextResponse.json({ texto: respuesta, datos, ...progreso(datos) })
}
