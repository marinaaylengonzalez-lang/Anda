// Asistente del panel (botón flotante): responde y hace cambios con las mismas acciones del panel.
// Solo para quien administra el alojamiento. La clave de DeepSeek vive solo en el servidor.
import { NextResponse } from 'next/server'
import { contextoNegocio } from '@/lib/negocio'
import { getProvincias } from '@/lib/datos'
import { idioma } from '@/lib/idioma'
import { ejecutar, HERRAMIENTAS, instrucciones } from '@/lib/asistente-panel'

export const maxDuration = 60
const LIMITE = Number(process.env.ASISTENTE_LIMITE_DIARIO ?? 150000)
const CAMBIAN = new Set(['actualizar_ficha', 'guardar_tipo_habitacion', 'bloquear_fechas', 'quitar_bloqueo', 'precio_por_fechas', 'cargar_reserva', 'cambiar_estado_reserva', 'publicar'])
type Msj = { role: 'user' | 'assistant' | 'tool'; content: string | null; tool_calls?: { id: string; type: string; function: { name: string; arguments: string } }[]; tool_call_id?: string }

function recortar(m: Msj[], max: number) {
  if (m.length <= max) return m
  const resto = m.slice(-max)
  const i = resto.findIndex((x) => x.role === 'user')
  return i < 0 ? [] : resto.slice(i)
}

export async function POST(req: Request) {
  if (!process.env.DEEPSEEK_API_KEY) return NextResponse.json({ error: 'El asistente todavía no está configurado.' }, { status: 503 })
  const { sb, user, est, rol, tiene, plan } = await contextoNegocio()
  if (!est || (rol !== 'owner' && rol !== 'admin')) return NextResponse.json({ error: 'Solo quien administra el alojamiento puede usar el asistente.' }, { status: 403 })

  let body: { texto?: unknown; nueva?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 }) }
  const texto = typeof body.texto === 'string' ? body.texto.trim().slice(0, 1500) : ''

  // Conversación del panel de este alojamiento (se guarda para retomarla)
  const { data: abierta } = await sb.from('asistente_sesiones').select('id, mensajes').eq('user_id', user.id).eq('estado', 'abierta').eq('establishment_id', est.id).order('updated_at', { ascending: false }).limit(1).maybeSingle()
  if (body.nueva === true) {
    if (abierta) await sb.from('asistente_sesiones').update({ estado: 'terminada' }).eq('id', abierta.id)
    return NextResponse.json({ ok: true })
  }
  if (!texto) return NextResponse.json({ mensajes: ((abierta?.mensajes as Msj[]) ?? []).filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content && !m.tool_calls).slice(-30).map((m) => ({ de: m.role === 'user' ? 'yo' : 'ia', texto: m.content })) })

  const desde = new Date(Date.now() - 864e5).toISOString()
  const { data: uso } = await sb.from('asistente_uso').select('tokens').eq('user_id', user.id).gte('creado', desde)
  if ((uso ?? []).reduce((n, r) => n + r.tokens, 0) >= LIMITE) return NextResponse.json({ error: 'Llegaste al uso diario del asistente. Mañana seguimos.' }, { status: 429 })

  let sesion = abierta
  if (!sesion) {
    const { data, error } = await sb.from('asistente_sesiones').insert({ establishment_id: est.id }).select('id, mensajes').single()
    if (error) return NextResponse.json({ error: 'No pudimos abrir la conversación.' }, { status: 500 })
    sesion = data
  }
  const [provincias, l] = await Promise.all([getProvincias(sb), idioma()])
  const c = { sb, est, tiene, planNombre: plan?.name ?? 'Aparecé', provincias }
  const mensajes = ((sesion.mensajes as Msj[]) ?? [])
  mensajes.push({ role: 'user', content: texto })

  let respuesta = '', tokens = 0
  const cambios: string[] = []
  for (let vuelta = 0; vuelta < 6 && !respuesta; vuelta++) {
    const r = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL ?? 'deepseek-flash', thinking: { type: 'disabled' }, temperature: 0.2, max_tokens: 1200,
        messages: [{ role: 'system', content: instrucciones(c, l === 'pt') }, ...recortar(mensajes, 40)], tools: HERRAMIENTAS,
      }),
      signal: AbortSignal.timeout(40000),
    }).catch(() => null)
    if (!r?.ok) { console.error('asistente-panel: DeepSeek respondió', r?.status); break }
    const j = await r.json()
    tokens += j.usage?.total_tokens ?? 0
    const m = j.choices?.[0]?.message
    if (!m) break
    if (!m.tool_calls?.length) { respuesta = String(m.content ?? '').replace(/[*#_`>]/g, '').trim().slice(0, 3000); break }
    mensajes.push({ role: 'assistant', content: m.content ?? null, tool_calls: m.tool_calls })
    for (const t of m.tool_calls) {
      let salida: Record<string, unknown>
      try { salida = await ejecutar(c, t.function?.name, JSON.parse(t.function?.arguments || '{}')) }
      catch (e) {
        // redirect() de una acción no aplica acá; cualquier otro error se informa sin detalles internos
        console.error('asistente-panel: herramienta', t.function?.name, e)
        salida = { error: 'No se pudo hacer ese cambio. Probá desde la sección del menú.' }
      }
      if (CAMBIAN.has(t.function?.name) && typeof salida.ok === 'string') cambios.push(salida.ok)
      // El resumen del alojamiento no se guarda entero en el historial: se recorta para no inflarlo
      mensajes.push({ role: 'tool', tool_call_id: t.id, content: JSON.stringify(salida).slice(0, 12000) })
    }
  }
  if (!respuesta) respuesta = cambios.length ? `Listo: ${cambios.join(' ')}` : 'Perdón, tuve un problema. ¿Me lo repetís?'
  mensajes.push({ role: 'assistant', content: respuesta })

  await Promise.all([
    // Lo que devolvieron las herramientas se guarda recortado: alcanza para el contexto y no infla la base
    sb.from('asistente_sesiones').update({ mensajes: recortar(mensajes, 60).map((m) => (m.role === 'tool' ? { ...m, content: (m.content ?? '').slice(0, 1500) } : m)) }).eq('id', sesion.id),
    tokens ? sb.from('asistente_uso').insert({ tokens: Math.min(tokens, 1000000) }) : null,
  ])
  return NextResponse.json({ texto: respuesta, cambios })
}
