// Solo navegador.
// Leaflet + OpenStreetMap desde CDN con versión fija e integridad: sin dependencias nuevas en el proyecto.
const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/'
const CSS_SRI = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
const JS_SRI = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='

export type L = any // eslint-disable-line @typescript-eslint/no-explicit-any

export function cargarLeaflet(): Promise<L> {
  const w = window as unknown as { L?: L; _leaflet?: Promise<L> }
  if (w.L) return Promise.resolve(w.L)
  if (w._leaflet) return w._leaflet
  w._leaflet = new Promise((ok, mal) => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: LEAFLET + 'leaflet.css', integrity: CSS_SRI, crossOrigin: '' })
    const js = Object.assign(document.createElement('script'), { src: LEAFLET + 'leaflet.js', integrity: JS_SRI, crossOrigin: '', async: true })
    js.onload = () => ok(w.L)
    js.onerror = () => mal(new Error('mapa'))
    document.head.append(css, js)
  })
  return w._leaflet
}

