// Textos e idiomas: módulo puro, sirve en servidor y navegador.
/** Idiomas de la parte pública. El panel de alojamientos sigue en castellano. */
export type Idioma = 'es' | 'en' | 'pt'
export type Txt = { es: string; en: string; pt: string }
export const IDIOMAS: { code: Idioma; nombre: string; html: string }[] = [
  { code: 'es', nombre: 'Español', html: 'es-AR' },
  { code: 'en', nombre: 'English', html: 'en' },
  { code: 'pt', nombre: 'Português', html: 'pt-BR' },
]
export const COOKIE_IDIOMA = 'anda_idioma'

/** t({ es, en, pt }) devuelve el texto en el idioma actual. */
export const traductor = (l: Idioma) => (x: Txt) => x[l]

// Tipos de alojamiento (vienen de la base en castellano)
const TIPOS: Record<string, [string, string]> = {
  hotel: ['Hotel', 'Hotel'], 'hotel-boutique': ['Boutique hotel', 'Hotel boutique'], hosteria: ['Inn', 'Pousada'], hostal: ['Guesthouse', 'Hostal'],
  hostel: ['Hostel', 'Hostel'], cabana: ['Cabin', 'Chalé'], 'apart-hotel': ['Apart-hotel', 'Apart-hotel'], departamento: ['Vacation apartment', 'Apartamento de temporada'],
  casa: ['Vacation home', 'Casa de temporada'], posada: ['Inn', 'Pousada'], lodge: ['Lodge', 'Lodge'], camping: ['Campsite', 'Camping'],
  glamping: ['Glamping', 'Glamping'], complejo: ['Holiday complex', 'Complexo turístico'], resort: ['Resort', 'Resort'], rural: ['Farm stay', 'Hospedagem rural'], otro: ['Other', 'Outros'],
}
const TIPOS_POR_NOMBRE: Record<string, string> = {
  Hotel: 'hotel', 'Hotel boutique': 'hotel-boutique', Hostería: 'hosteria', Hostal: 'hostal', Hostel: 'hostel', Cabaña: 'cabana', 'Apart hotel': 'apart-hotel',
  'Departamento turístico': 'departamento', 'Casa de alquiler turístico': 'casa', Posada: 'posada', Lodge: 'lodge', Camping: 'camping', Glamping: 'glamping',
  'Complejo turístico': 'complejo', Resort: 'resort', 'Alojamiento rural': 'rural', Otros: 'otro',
}
/** Traduce un tipo por código ("cabana") o por su nombre en castellano ("Cabaña"). */
export function tipoEn(l: Idioma, codigoONombre: string | null) {
  if (!codigoONombre || l === 'es') return codigoONombre
  const code = TIPOS[codigoONombre] ? codigoONombre : TIPOS_POR_NOMBRE[codigoONombre]
  return code ? TIPOS[code][l === 'en' ? 0 : 1] : codigoONombre
}

/** Precio de referencia en dólares para visitantes del exterior. */
export function refUsd(l: Idioma, ars: number | null, cambio: number | null | undefined, moneda?: string | null) {
  if (l === 'es' || ars == null || !cambio || (moneda && moneda !== 'ARS')) return ''
  return ` (≈ US$ ${Math.round(Number(ars) / cambio).toLocaleString('en-US')})`
}

export const ESTADOS_I18N: Record<string, Txt> = {
  pendiente: { es: 'Pendiente', en: 'Pending', pt: 'Pendente' },
  sena_pendiente: { es: 'Seña pendiente', en: 'Deposit pending', pt: 'Sinal pendente' },
  confirmada: { es: 'Confirmada', en: 'Confirmed', pt: 'Confirmada' },
  parcialmente_pagada: { es: 'Parcialmente pagada', en: 'Partially paid', pt: 'Parcialmente paga' },
  pagada: { es: 'Pagada', en: 'Paid', pt: 'Paga' },
  check_in: { es: 'En estadía', en: 'Checked in', pt: 'Hospedado' },
  finalizada: { es: 'Finalizada', en: 'Completed', pt: 'Concluída' },
  cancelada: { es: 'Cancelada', en: 'Cancelled', pt: 'Cancelada' },
}

// Servicios que eligen los alojamientos (se guardan en castellano)
const SERVICIOS: Record<string, [string, string]> = {
  'Wi-Fi': ['Wi-Fi', 'Wi-Fi'], Desayuno: ['Breakfast', 'Café da manhã'], Piscina: ['Pool', 'Piscina'], Estacionamiento: ['Parking', 'Estacionamento'],
  'Aire acondicionado': ['Air conditioning', 'Ar-condicionado'], Calefacción: ['Heating', 'Aquecimento'], 'Admite mascotas': ['Pets allowed', 'Aceita pets'],
  Accesible: ['Accessible', 'Acessível'], Cocina: ['Kitchen', 'Cozinha'], Parrilla: ['Barbecue grill', 'Churrasqueira'], 'Ropa de cama': ['Bed linen', 'Roupa de cama'],
  Toallas: ['Towels', 'Toalhas'], TV: ['TV', 'TV'], Lavarropas: ['Washing machine', 'Máquina de lavar'], 'Recepción 24 h': ['24-hour front desk', 'Recepção 24 h'],
  Traslados: ['Transfers', 'Transfer'], 'Vista al lago': ['Lake view', 'Vista para o lago'], 'Vista a la montaña': ['Mountain view', 'Vista para a montanha'],
  'Cerca de la playa': ['Near the beach', 'Perto da praia'], Jardín: ['Garden', 'Jardim'], Quincho: ['Barbecue area', 'Área de churrasco'],
  'Juegos para niños': ['Kids’ playground', 'Playground'], 'Baño privado': ['Private bathroom', 'Banheiro privativo'], Ventilador: ['Fan', 'Ventilador'],
  Heladera: ['Fridge', 'Geladeira'], Microondas: ['Microwave', 'Micro-ondas'], 'Pava eléctrica': ['Electric kettle', 'Chaleira elétrica'], Vajilla: ['Dishes and cutlery', 'Louças e talheres'],
  'Secador de pelo': ['Hair dryer', 'Secador de cabelo'], 'Caja fuerte': ['Safe', 'Cofre'], Escritorio: ['Desk', 'Escrivaninha'], 'Parrilla privada': ['Private grill', 'Churrasqueira privativa'],
  'Balcón o terraza': ['Balcony or terrace', 'Varanda ou terraço'], Cochera: ['Covered parking', 'Garagem coberta'], 'Vista al jardín': ['Garden view', 'Vista para o jardim'],
  'Vista a la pileta': ['Pool view', 'Vista para a piscina'],
}
export const servicioEn = (l: Idioma, s: string) => (l === 'es' ? s : SERVICIOS[s]?.[l === 'en' ? 0 : 1] ?? s)

/** Políticas de cancelación estándar que elige el alojamiento (las mismas palabras en el panel y en la ficha). */
export const CANCELACION: Record<'flexible' | 'moderada' | 'estricta', Txt & { nombre: Txt }> = {
  flexible: { nombre: { es: 'Flexible', en: 'Flexible', pt: 'Flexível' }, es: 'Cancelación sin costo hasta 24 horas antes de la llegada.', en: 'Free cancellation up to 24 hours before arrival.', pt: 'Cancelamento sem custo até 24 horas antes da chegada.' },
  moderada: { nombre: { es: 'Moderada', en: 'Moderate', pt: 'Moderada' }, es: 'Cancelación sin costo hasta 7 días antes de la llegada. Después, el alojamiento puede retener la seña.', en: 'Free cancellation up to 7 days before arrival. After that, the host may keep the deposit.', pt: 'Cancelamento sem custo até 7 dias antes da chegada. Depois, a hospedagem pode reter o sinal.' },
  estricta: { nombre: { es: 'Estricta', en: 'Strict', pt: 'Rígida' }, es: 'Cancelación sin costo hasta 30 días antes de la llegada. Después, el alojamiento puede retener la seña.', en: 'Free cancellation up to 30 days before arrival. After that, the host may keep the deposit.', pt: 'Cancelamento sem custo até 30 dias antes da chegada. Depois, a hospedagem pode reter o sinal.' },
}
