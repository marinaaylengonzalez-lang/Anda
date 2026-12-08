import type { Metadata } from 'next'
import type { Idioma } from './idioma-textos'

// Ayudas de SEO compartidas: direcciones por idioma (hreflang), canónica y datos de la marca para JSON-LD.
export const SITIO = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === 'production' ? 'https://www.rentalmundo.com' : 'http://localhost:3000')).replace(/\/$/, '')
export const MARCA = 'RentalMundo'
export const LOCALE: Record<Idioma, string> = { es: 'es_AR', en: 'en_US', pt: 'pt_BR' }

/** Misma ruta en otro idioma: castellano sin parámetro, inglés y portugués con ?lang= */
export function enIdioma(ruta: string, l: Idioma) {
  const u = new URL(ruta, 'http://x')
  if (l === 'es') u.searchParams.delete('lang')
  else u.searchParams.set('lang', l)
  return u.pathname + u.search
}

/** Canónica del idioma actual y alternativas hreflang de las tres versiones. */
export function alternos(ruta: string, l: Idioma): Metadata['alternates'] {
  return {
    canonical: enIdioma(ruta, l),
    languages: { 'es-AR': enIdioma(ruta, 'es'), en: enIdioma(ruta, 'en'), 'pt-BR': enIdioma(ruta, 'pt'), 'x-default': enIdioma(ruta, 'es') },
  }
}

/** Corta un texto para meta description sin dejar palabras partidas. */
export function resumen(texto: string, max = 155) {
  const limpio = texto.replace(/\s+/g, ' ').trim()
  if (limpio.length <= max) return limpio
  const corte = limpio.slice(0, max)
  const punto = corte.lastIndexOf('. ')
  return punto > max * 0.6 ? corte.slice(0, punto + 1) : corte.slice(0, corte.lastIndexOf(' ')).replace(/[,;:·-]$/, '') + '…'
}

/** La organización que publica el sitio, para enlazar desde los demás JSON-LD. */
export const ORGANIZACION = {
  '@type': 'Organization', '@id': `${SITIO}/#organizacion`, name: MARCA, url: SITIO,
  logo: `${SITIO}/logo.png`, slogan: 'Viajes · Estadías · Experiencias',
  description: 'Plataforma argentina de alojamientos donde los viajeros reservan directo con el alojamiento, sin comisión por reserva.',
  areaServed: [{ '@type': 'Country', name: 'Argentina' }, { '@type': 'Country', name: 'Brasil' }],
  contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', telephone: '+54 9 3757 65-6783', availableLanguage: ['es', 'pt', 'en'] },
}

/** Imagen para compartir en redes. Next reemplaza el openGraph entero de cada página, así que hay que repetirla. */
export const OG_IMAGEN = { url: '/og-rentalmundo-es.jpg', width: 1200, height: 630, alt: 'RentalMundo · Viajes, estadías y experiencias' }
