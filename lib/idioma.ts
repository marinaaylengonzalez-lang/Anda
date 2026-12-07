import { cookies, headers } from 'next/headers'
import { COOKIE_IDIOMA, traductor, type Idioma } from './idioma-textos'

// Solo servidor: lee el idioma elegido. Lo demás está en idioma-textos (sirve también en el navegador).
export * from './idioma-textos'

/** Idioma de la dirección (?lang=, lo pasa el proxy), si no el elegido (cookie) o, la primera vez, el del navegador. */
export async function idioma(): Promise<Idioma> {
  const h = (await headers()).get('x-idioma')
  if (h === 'es' || h === 'en' || h === 'pt') return h
  const c = (await cookies()).get(COOKIE_IDIOMA)?.value
  if (c === 'es' || c === 'en' || c === 'pt') return c
  const al = ((await headers()).get('accept-language') ?? '').toLowerCase()
  const primero = al.split(',')[0]?.trim().slice(0, 2)
  return primero === 'pt' ? 'pt' : primero === 'en' ? 'en' : 'es'
}

export async function textos() {
  const l = await idioma()
  return { l, t: traductor(l) }
}
