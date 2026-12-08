// Asistente con IA para crear o completar la ficha hablando (DeepSeek).
// La IA solo propone datos: acá se validan uno por uno y quedan en el borrador de la conversación.
// La ficha real cambia recién cuando el dueño revisa y guarda (con las mismas validaciones del formulario).
import { CANCELACION } from './idioma-textos'
import { SERVICIOS } from './datos'

export const ESTADOS = ['confirmado', 'pendiente', 'no_dado', 'verificar'] as const
export type EstadoDato = (typeof ESTADOS)[number]

export type Habitacion = {
  type_name: string; cantidad: number; capacity: number | null; beds: string | null
  base_price_ars: number | null; min_nights: number | null; size_m2: number | null; description: string | null
}
export type Valores = Partial<{
  name: string; type_code: string; province_id: number; city: string; address: string; postal_code: string
  description: string; amenities: string[]; whatsapp: string; phone: string; email: string; website: string
  check_in_time: string; check_out_time: string; cancel_policy: string; policies: string
  kids_free_under: number; cleaning_fee_ars: number; vat_mode: string
}>
export type Datos = { valores: Valores; estados: Record<string, EstadoDato>; habitaciones: Habitacion[] }
export type Contexto = { tipos: { code: string; name: string }[]; provincias: { id: number; name: string; pais: string }[] }

export const vacio = (): Datos => ({ valores: {}, estados: {}, habitaciones: [] })

/** Lo que tiene que quedar respondido (con dato o con "no lo sabe") para dar la ficha por completa. */
export const PASOS: { clave: string; texto: string }[] = [
  { clave: 'name', texto: 'Nombre' },
  { clave: 'type_code', texto: 'Tipo de alojamiento' },
  { clave: 'province_id', texto: 'Provincia o estado' },
  { clave: 'city', texto: 'Ciudad' },
  { clave: 'address', texto: 'Dirección' },
  { clave: 'habitaciones', texto: 'Habitaciones y capacidad' },
  { clave: 'precio', texto: 'Precio por noche' },
  { clave: 'amenities', texto: 'Servicios' },
  { clave: 'whatsapp', texto: 'WhatsApp' },
  { clave: 'check_in_time', texto: 'Horario de entrada' },
  { clave: 'check_out_time', texto: 'Horario de salida' },
  { clave: 'cancel_policy', texto: 'Política de cancelación' },
  { clave: 'description', texto: 'Descripción' },
]

export function progreso(d: Datos) {
  const hecho = (k: string) => {
    if (d.estados[k] === 'no_dado') return true
    if (k === 'habitaciones') return d.habitaciones.some((h) => h.capacity)
    if (k === 'precio') return d.habitaciones.some((h) => h.base_price_ars != null)
    const v = d.valores[k as keyof Valores]
    return Array.isArray(v) ? v.length > 0 : v != null && v !== ''
  }
  const faltan = PASOS.filter((p) => !hecho(p.clave)).map((p) => p.texto)
  return { porcentaje: Math.round(((PASOS.length - faltan.length) / PASOS.length) * 100), faltan }
}

export const normal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
/** Provincia o estado por nombre, sin importar acentos ni mayúsculas. */
export function buscarProvincia<T extends { name: string }>(nombre: string, provincias: T[]) {
  const n = normal(nombre)
  if (n.length < 3) return undefined
  return provincias.find((x) => normal(x.name) === n) ?? provincias.find((x) => normal(x.name).includes(n) || n.includes(normal(x.name)))
}
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const entero = (v: unknown, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min && n <= max ? n : null
}
const hora = (v: unknown) => {
  const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(texto(v, 5))
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return null
  return `${m[1].padStart(2, '0')}:${m[2] ?? '00'}`
}

/** Aplica lo que propone la IA. Devuelve avisos de lo que no se pudo guardar, para que repregunte. */
export function aplicar(d: Datos, args: Record<string, unknown>, c: Contexto): string[] {
  const avisos: string[] = []
  const v = d.valores
  const campos = (args.campos && typeof args.campos === 'object' ? args.campos : {}) as Record<string, unknown>
  const poner = (k: keyof Valores, valor: unknown, error: string) => {
    if (valor === null || valor === '' || valor === undefined) { avisos.push(error); return }
    ;(v as Record<string, unknown>)[k] = valor
    if (!d.estados[k]) d.estados[k] = 'confirmado'
  }

  for (const [k, bruto] of Object.entries(campos)) {
    if (bruto == null || bruto === '') continue
    switch (k) {
      case 'name': { const s = texto(bruto, 120); poner('name', s.length >= 2 ? s : null, 'El nombre tiene que tener al menos 2 letras.'); break }
      case 'type_code': poner('type_code', c.tipos.some((t) => t.code === bruto) ? bruto : null, `Tipo no válido. Opciones: ${c.tipos.map((t) => t.code).join(', ')}.`); break
      case 'provincia': {
        const p = buscarProvincia(String(bruto), c.provincias)
        poner('province_id', p?.id ?? null, `No encontré la provincia o estado "${String(bruto).slice(0, 40)}". Preguntá de nuevo.`)
        break
      }
      case 'city': poner('city', texto(bruto, 80) || null, 'Falta la ciudad.'); break
      case 'address': poner('address', texto(bruto, 160) || null, 'Falta la dirección.'); break
      case 'postal_code': { const s = texto(bruto, 8).replace(/\s/g, ''); poner('postal_code', /^[A-Za-z0-9]{4,8}$/.test(s) ? s : null, 'El código postal tiene de 4 a 8 letras o números.'); break }
      case 'description': poner('description', texto(bruto, 5000) || null, 'Falta la descripción.'); break
      case 'amenities':
        if (Array.isArray(bruto)) poner('amenities', [...new Set(bruto.map((a) => texto(a, 40)).filter(Boolean))].slice(0, 40), 'Faltan los servicios.')
        break
      case 'whatsapp': { const s = String(bruto).replace(/\D/g, ''); poner('whatsapp', s.length >= 8 && s.length <= 15 ? s : null, 'WhatsApp no válido: pedilo con código de país y área (ej. 54 9 3757 123456).'); break }
      case 'phone': { const s = texto(bruto, 25); poner('phone', /^[0-9+ ()-]{6,25}$/.test(s) ? s : null, 'Teléfono no válido.'); break }
      case 'email': { const s = texto(bruto, 160).toLowerCase().replace(/\s/g, ''); poner('email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) ? s : null, 'Email no válido: pedí que lo deletree.'); break }
      case 'website': {
        let s = texto(bruto, 200).replace(/\s/g, '')
        if (s && !/^https?:\/\//i.test(s)) s = 'https://' + s
        poner('website', /^https?:\/\/[^/\s]+\.[^/\s]+/i.test(s) ? s : null, 'Sitio web no válido.')
        break
      }
      case 'check_in_time': poner('check_in_time', hora(bruto), 'Horario de entrada no válido (HH:MM).'); break
      case 'check_out_time': poner('check_out_time', hora(bruto), 'Horario de salida no válido (HH:MM).'); break
      case 'cancel_policy': poner('cancel_policy', typeof bruto === 'string' && bruto in CANCELACION ? bruto : null, 'Política de cancelación: flexible, moderada o estricta.'); break
      case 'policies': poner('policies', texto(bruto, 4000) || null, 'Faltan las políticas.'); break
      case 'kids_free_under': poner('kids_free_under', entero(bruto, 1, 17), 'La edad de niños sin cargo va de 1 a 17.'); break
      case 'cleaning_fee_ars': { const n = Number(bruto); poner('cleaning_fee_ars', Number.isFinite(n) && n >= 0 ? n : null, 'Cargo de limpieza no válido.'); break }
      case 'vat_mode': poner('vat_mode', ['incluido', 'mas_iva', 'no_aplica'].includes(String(bruto)) ? bruto : null, 'IVA: incluido, mas_iva o no_aplica.'); break
    }
  }

  if (Array.isArray(args.habitaciones)) {
    const lista: Habitacion[] = []
    for (const h of args.habitaciones.slice(0, 20) as Record<string, unknown>[]) {
      const nombre = texto(h?.type_name, 80)
      if (!nombre) { avisos.push('Cada tipo de habitación necesita un nombre.'); continue }
      const precio = h.base_price_ars == null || h.base_price_ars === '' ? null : Number(h.base_price_ars)
      lista.push({
        type_name: nombre,
        cantidad: entero(h.cantidad, 1, 60) ?? 1,
        capacity: entero(h.capacity, 1, 30),
        beds: texto(h.beds, 120) || null,
        base_price_ars: precio != null && Number.isFinite(precio) && precio >= 0 ? precio : null,
        min_nights: entero(h.min_nights, 1, 60),
        size_m2: entero(h.size_m2, 5, 2000),
        description: texto(h.description, 1500) || null,
      })
      if (precio != null && !(Number.isFinite(precio) && precio >= 0)) avisos.push(`Precio no válido en ${nombre}.`)
    }
    if (lista.length) d.habitaciones = lista
  }

  if (args.estados && typeof args.estados === 'object') {
    for (const [k, e] of Object.entries(args.estados as Record<string, unknown>)) {
      if (k.length <= 40 && (ESTADOS as readonly string[]).includes(String(e))) d.estados[k] = e as EstadoDato
    }
  }
  return avisos
}

/** Herramienta que la IA usa para ir guardando lo que dice el dueño. */
export function herramientas(c: Contexto) {
  return [{
    type: 'function',
    function: {
      name: 'guardar_datos',
      description: 'Guarda en el borrador los datos que el dueño acaba de decir. Llamala apenas aparezca un dato. Mandá solo lo nuevo o corregido.',
      parameters: {
        type: 'object',
        properties: {
          campos: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Nombre comercial' },
              type_code: { type: 'string', enum: c.tipos.map((t) => t.code) },
              provincia: { type: 'string', description: 'Provincia (Argentina) o estado (Brasil), por nombre' },
              city: { type: 'string' }, address: { type: 'string' }, postal_code: { type: 'string' },
              description: { type: 'string', description: 'Descripción comercial, solo con datos que dio el dueño' },
              amenities: { type: 'array', items: { type: 'string' }, description: 'Lista completa de servicios' },
              whatsapp: { type: 'string' }, phone: { type: 'string' }, email: { type: 'string' }, website: { type: 'string' },
              check_in_time: { type: 'string', description: 'HH:MM' }, check_out_time: { type: 'string', description: 'HH:MM' },
              cancel_policy: { type: 'string', enum: Object.keys(CANCELACION) },
              policies: { type: 'string', description: 'Otras reglas: seña, mascotas, temporada alta y baja, condiciones especiales' },
              kids_free_under: { type: 'integer' }, cleaning_fee_ars: { type: 'number' },
              vat_mode: { type: 'string', enum: ['incluido', 'mas_iva', 'no_aplica'] },
            },
          },
          habitaciones: {
            type: 'array',
            description: 'Lista COMPLETA de tipos de habitación o unidades (reemplaza la anterior)',
            items: {
              type: 'object',
              properties: {
                type_name: { type: 'string', description: 'Ej.: Cabaña para 4, Habitación doble' },
                cantidad: { type: 'integer', description: 'Cuántas unidades iguales hay' },
                capacity: { type: 'integer', description: 'Personas por unidad' },
                beds: { type: 'string', description: 'Camas, ej.: 1 matrimonial y 2 simples' },
                base_price_ars: { type: 'number', description: 'Precio por noche por unidad en la moneda del alojamiento' },
                min_nights: { type: 'integer' }, size_m2: { type: 'integer' },
                description: { type: 'string', description: 'Baños y características de la unidad' },
              },
              required: ['type_name'],
            },
          },
          estados: {
            type: 'object',
            description: 'Estado por campo: confirmado (lo dijo claro), verificar (dudoso o redactado por vos), no_dado (no lo sabe o no quiere decirlo), pendiente',
            additionalProperties: { type: 'string', enum: [...ESTADOS] },
          },
        },
      },
    },
  }]
}

export function instrucciones(d: Datos, c: Contexto, pt: boolean, moneda: string) {
  const p = progreso(d)
  return `Sos el asistente de RentalMundo que ayuda a un dueño a cargar su alojamiento hablando. ${pt ? 'Hablá en portugués de Brasil, cálido y simple.' : 'Hablá en español rioplatense (vos), cálido y simple.'}
Tus respuestas se leen en voz alta: frases cortas, sin listas, sin emojis, sin markdown. Una o dos preguntas por turno.
Orden sugerido: nombre y tipo, ubicación (provincia, ciudad, dirección), habitaciones o unidades (cuántas, capacidad, camas, baños), precio por noche (moneda: ${moneda}) y estadía mínima, servicios, contacto (WhatsApp, teléfono, email, web), horarios de entrada y salida, cancelación y otras reglas.
Reglas:
- Llamá a guardar_datos apenas el dueño diga un dato. Nunca inventes datos: si algo no está claro, repreguntá. Si no lo sabe, marcalo no_dado y seguí.
- No inventes precios, disponibilidad, vistas, distancias ni servicios.
- Si una herramienta devuelve avisos, pedí el dato de nuevo.
- No pidas redes sociales, documentos, datos bancarios ni contraseñas.
- Cuando estén casi todos los datos, redactá una descripción atractiva de 300 a 900 caracteres SOLO con lo que dijo el dueño, guardala con estado verificar, y decile que toque "Revisar y guardar" para ver la ficha. Vos nunca publicás: publica el dueño.
- Si te pregunta otra cosa del panel, respondé breve y volvé a la carga.
Servicios: usá estos nombres cuando correspondan: ${SERVICIOS.join(', ')}.
Cancelación: ${Object.entries(CANCELACION).map(([k, x]) => `${k} = ${x.es}`).join(' ')}
Tipos válidos: ${c.tipos.map((t) => `${t.code} (${t.name})`).join(', ')}.
Avance: ${p.porcentaje}%. Falta: ${p.faltan.join(', ') || 'nada'}.
Borrador actual: ${JSON.stringify(d)}`
}
