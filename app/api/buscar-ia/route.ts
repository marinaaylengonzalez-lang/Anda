// Buscador con IA para viajeros: entiende el pedido ("algo frente al mar en Floripa del 10 al 15 de enero, lo más barato"),
// lo convierte en filtros, busca con la misma búsqueda del sitio y responde SOLO con alojamientos reales.
// Sin cuenta: tope diario por huella anónima. La clave de DeepSeek vive solo en el servidor.
import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { supabaseServidor } from '@/lib/supabase'
import { conMoneda, getProvincias, getTipos } from '@/lib/datos'
import { dinero, esFecha, hoyAR, sumarDias } from '@/lib/formato'
import { buscarProvincia, normal } from '@/lib/asistente'
import type { Resultado } from '@/components/TarjetaAlojamiento'

export const maxDuration = 40
type Idioma = 'es' | 'en' | 'pt'
const MENSAJE = {
  limite: { es: 'Hiciste muchas búsquedas con IA por hoy. Podés seguir con el buscador de arriba.', en: 'You reached today’s AI search limit. You can keep using the search form above.', pt: 'Você atingiu o limite de buscas com IA de hoje. Use o buscador acima.' },
  falla: { es: 'No pude buscar ahora. Probá de nuevo o usá el buscador de arriba.', en: 'I couldn’t search right now. Try again or use the search form above.', pt: 'Não consegui buscar agora. Tente de novo ou use o buscador acima.' },
}

async function deepseek(messages: unknown[], tools?: unknown[]) {
  const r = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
    body: JSON.stringify({ model: process.env.DEEPSEEK_MODEL ?? 'deepseek-flash', thinking: { type: 'disabled' }, temperature: 0.2, max_tokens: 500, messages, ...(tools ? { tools } : {}) }),
    signal: AbortSignal.timeout(25000),
  }).catch(() => null)
  if (!r?.ok) { console.error('buscar-ia: DeepSeek respondió', r?.status); return null }
  return (await r.json()).choices?.[0]?.message ?? null
}

export async function POST(req: Request) {
  let body: { texto?: unknown; historial?: unknown; l?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 }) }
  const l: Idioma = body.l === 'en' || body.l === 'pt' ? body.l : 'es'
  const texto = typeof body.texto === 'string' ? body.texto.trim().slice(0, 500) : ''
  if (texto.length < 3) return NextResponse.json({ error: 'Contame qué buscás.' }, { status: 400 })
  if (!process.env.DEEPSEEK_API_KEY) return NextResponse.json({ error: MENSAJE.falla[l] }, { status: 503 })
  // Hasta 6 mensajes anteriores, solo texto, para entender "y más barato?"
  const historial = (Array.isArray(body.historial) ? body.historial : []).slice(-6)
    .filter((m): m is { de: string; texto: string } => !!m && typeof m.texto === 'string' && (m.de === 'yo' || m.de === 'ia'))
    .map((m) => ({ role: m.de === 'yo' ? 'user' : 'assistant', content: m.texto.slice(0, 600) }))

  const sb = await supabaseServidor()
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'sin-ip'
  const huella = createHash('sha256').update(ip + (process.env.CRON_SECRET ?? 'rentalmundo')).digest('hex')
  const { data: hayCupo } = await sb.rpc('cupo_busqueda_ia', { p_huella: huella, p_por_persona: Number(process.env.BUSCAR_IA_POR_PERSONA ?? 30), p_total: Number(process.env.BUSCAR_IA_TOTAL ?? 3000) })
  if (!hayCupo) return NextResponse.json({ error: MENSAJE.limite[l] }, { status: 429 })

  const [provincias, tipos] = await Promise.all([getProvincias(sb), getTipos(sb)])
  const hoy = hoyAR()
  const idioma = { es: 'español rioplatense (vos)', en: 'English', pt: 'português do Brasil' }[l]
  const sistema = `Sos el buscador de RentalMundo, alojamientos en Argentina y Brasil con reserva directa sin comisión. Hoy es ${hoy}. Respondé en ${idioma}, breve y cálido, sin markdown.
Para buscar, llamá a la herramienta buscar. Si el pedido es muy vago (sin lugar ni tipo ni nada), preguntá en una frase dónde quiere ir.
Convertí fechas relativas ("este finde", "del 10 al 15 de enero") a AAAA-MM-DD a partir de hoy, siempre en el futuro. Ciudades conocidas: "Floripa" es Florianópolis (Santa Catarina), "Rio" es Rio de Janeiro, "Iguazú" es Puerto Iguazú (Misiones) y "Foz" es Foz do Iguaçu (Paraná).
Características pedidas (frente al mar, pileta, mascotas, desayuno, vista) van en palabras, cortas y en el idioma del alojamiento (español o portugués), con sinónimos: ej. ["mar","playa","praia"].
Provincias y estados: ${provincias.map((p) => p.name).join(', ')}. Tipos: ${tipos.map((t) => t.code).join(', ')}.`
  const herramienta = [{
    type: 'function',
    function: {
      name: 'buscar', description: 'Busca alojamientos publicados en RentalMundo',
      parameters: { type: 'object', properties: {
        provincia: { type: 'string' }, ciudad: { type: 'string' }, tipo: { type: 'string', enum: tipos.map((t) => t.code) },
        huespedes: { type: 'integer' }, entrada: { type: 'string', description: 'AAAA-MM-DD' }, salida: { type: 'string', description: 'AAAA-MM-DD' },
        orden: { type: 'string', enum: ['recomendados', 'precio'] },
        palabras: { type: 'array', items: { type: 'string' }, description: 'Características pedidas, con sinónimos' },
      } },
    },
  }]

  const mensajes: unknown[] = [{ role: 'system', content: sistema }, ...historial, { role: 'user', content: texto }]
  const m = await deepseek(mensajes, herramienta)
  if (!m) return NextResponse.json({ error: MENSAJE.falla[l] }, { status: 502 })
  const llamada = m.tool_calls?.[0]
  if (!llamada) return NextResponse.json({ texto: String(m.content ?? '').replace(/[*#_`>]/g, '').slice(0, 800), resultados: [] })

  // Los filtros que propone la IA se validan antes de usarlos
  let a: Record<string, unknown> = {}
  try { a = JSON.parse(llamada.function?.arguments || '{}') } catch { /* sin filtros */ }
  const prov = typeof a.provincia === 'string' ? buscarProvincia(a.provincia, provincias) : undefined
  const ciudad = typeof a.ciudad === 'string' ? a.ciudad.trim().slice(0, 60) || undefined : undefined
  const tipo = tipos.some((t) => t.code === a.tipo) ? String(a.tipo) : undefined
  const huespedes = Number.isInteger(a.huespedes) && Number(a.huespedes) >= 1 && Number(a.huespedes) <= 30 ? Number(a.huespedes) : undefined
  let entrada = esFecha(a.entrada) && a.entrada >= hoy ? a.entrada : undefined
  let salida = esFecha(a.salida) && entrada && a.salida > entrada ? a.salida : undefined
  if (entrada && !salida) salida = sumarDias(entrada, 1)
  if (salida && salida > sumarDias(hoy, 540)) { entrada = undefined; salida = undefined }
  const porPrecio = a.orden === 'precio'
  const palabras = (Array.isArray(a.palabras) ? a.palabras : []).filter((p): p is string => typeof p === 'string').map((p) => normal(p).slice(0, 30)).filter((p) => p.length >= 3).slice(0, 8)

  const { data, error } = await sb.rpc('buscar_alojamientos', {
    p_provincia: prov?.id ?? null, p_ciudad: ciudad ?? null, p_tipo: tipo ?? null, p_huespedes: huespedes ?? null,
    p_limite: 48, p_desde: 0, p_entrada: entrada ?? null, p_salida: salida ?? null,
  })
  if (error) return NextResponse.json({ error: MENSAJE.falla[l] }, { status: 502 })
  let filas = (data ?? []) as Resultado[]

  // Características: se buscan en el nombre, la descripción y los servicios que cargó cada alojamiento (nada inventado)
  let coinciden = true
  if (palabras.length && filas.length) {
    const { data: extra } = await sb.from('establishments').select('slug, description, amenities').in('slug', filas.map((f) => f.slug))
    const texto = new Map((extra ?? []).map((e) => [e.slug, normal(`${e.description ?? ''} ${(e.amenities ?? []).join(' ')}`)]))
    const con = filas.filter((f) => palabras.some((p) => normal(f.name).includes(p) || texto.get(f.slug)?.includes(p)))
    coinciden = con.length > 0
    if (coinciden) filas = con
  }
  if (porPrecio) filas = [...filas].sort((x, y) => (x.desde_ars ?? Infinity) - (y.desde_ars ?? Infinity))
  const resultados = await conMoneda(sb, filas.slice(0, 6))

  const filtros = { provincia: prov?.name, ciudad, tipo, huespedes, entrada, salida, orden: porPrecio ? 'precio' : 'recomendados', palabras }
  const hechos = resultados.map((r) => ({ nombre: r.name, tipo: r.type_name, lugar: [r.city, r.province].filter(Boolean).join(', '), desde_por_noche: r.desde_ars != null ? dinero(r.desde_ars, r.moneda) : 'sin precio cargado', libre_en_fechas: r.disponible ?? 'sin dato', puntaje: r.puntaje }))
  const resumen = await deepseek([...mensajes, { role: 'assistant', content: null, tool_calls: [llamada] }, {
    role: 'tool', tool_call_id: llamada.id,
    content: JSON.stringify({ filtros, total: filas.length, caracteristicas_encontradas: palabras.length ? coinciden : null, resultados: hechos }),
  }, { role: 'system', content: 'Contá en 1 a 3 frases qué encontraste, usando SOLO estos datos. No inventes precios, vistas ni distancias. Si caracteristicas_encontradas es false, aclará que ningún alojamiento menciona eso y que mostrás los más cercanos a lo pedido. Si no hay resultados, sugerí ampliar la zona o cambiar fechas. Las tarjetas se muestran debajo: no repitas la lista entera.' }])

  const consulta = new URLSearchParams(Object.entries({ entrada, salida, huespedes }).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString()
  const ver = new URLSearchParams(Object.entries({ provincia: prov?.id, ciudad, tipo, huespedes, entrada, salida }).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString()
  return NextResponse.json({
    texto: String(resumen?.content ?? '').replace(/[*#_`>]/g, '').slice(0, 800) || (resultados.length ? '' : MENSAJE.falla[l]),
    resultados, consulta: consulta ? `?${consulta}` : '', verTodos: `/alojamientos${ver ? `?${ver}` : ''}`,
  })
}
