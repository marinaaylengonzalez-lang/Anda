'use client'
import { useEffect, useRef, useState } from 'react'

// Leaflet + OpenStreetMap desde CDN con versión fija e integridad: sin dependencias nuevas en el proyecto.
const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/'
const CSS_SRI = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
const JS_SRI = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='

type L = any // eslint-disable-line @typescript-eslint/no-explicit-any

function cargarLeaflet(): Promise<L> {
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

const redondear = (n: number) => Math.round(n * 1e6) / 1e6

/** Mapa para marcar la ubicación: tocá el mapa o arrastrá el pin. Completa los campos lat y lng del formulario. */
export default function MapaUbicacion({ lat, lng }: { lat: number | null; lng: number | null }) {
  const caja = useRef<HTMLDivElement>(null)
  const mapa = useRef<L>(null)
  const pin = useRef<L>(null)
  const [pos, setPosNum] = useState<{ lat: number; lng: number } | null>(lat != null && lng != null ? { lat: Number(lat), lng: Number(lng) } : null)
  const [txt, setTxt] = useState({ lat: lat != null ? String(lat) : '', lng: lng != null ? String(lng) : '' })
  const setPos = (p: { lat: number; lng: number } | null) => { setPosNum(p); setTxt(p ? { lat: String(p.lat), lng: String(p.lng) } : { lat: '', lng: '' }) }
  const [aviso, setAviso] = useState('')
  const [buscando, setBuscando] = useState(false)

  function marcar(Lf: L, p: { lat: number; lng: number }, centrar = false) {
    const q = { lat: redondear(p.lat), lng: redondear(p.lng) }
    setPos(q)
    if (!pin.current) {
      pin.current = Lf.marker([q.lat, q.lng], { draggable: true, keyboard: true, title: 'Tu alojamiento' }).addTo(mapa.current)
      pin.current.on('dragend', () => { const ll = pin.current.getLatLng(); setPos({ lat: redondear(ll.lat), lng: redondear(ll.lng) }) })
    } else pin.current.setLatLng([q.lat, q.lng])
    if (centrar) mapa.current.setView([q.lat, q.lng], 17)
  }

  useEffect(() => {
    let vivo = true
    cargarLeaflet().then((Lf) => {
      if (!vivo || !caja.current || mapa.current) return
      mapa.current = Lf.map(caja.current).setView(pos ? [pos.lat, pos.lng] : [-38.4, -63.6], pos ? 16 : 4)
      Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa.current)
      if (pos) marcar(Lf, pos)
      mapa.current.on('click', (e: L) => marcar(Lf, e.latlng))
    }).catch(() => setAviso('No pudimos cargar el mapa. Podés escribir las coordenadas a mano.'))
    return () => { vivo = false; mapa.current?.remove(); mapa.current = null; pin.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Escribir a mano: si las dos coordenadas son válidas, el pin se mueve solo. */
  async function escribir(t: { lat: string; lng: string }) {
    setTxt(t)
    const la = Number(t.lat.replace(',', '.')), lo = Number(t.lng.replace(',', '.'))
    if (t.lat && t.lng && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !isNaN(la) && !isNaN(lo) && mapa.current) {
      const Lf = await cargarLeaflet()
      setPosNum({ lat: la, lng: lo })
      if (!pin.current) marcar(Lf, { lat: la, lng: lo }, true)
      else { pin.current.setLatLng([la, lo]); mapa.current.setView([la, lo]) }
      setTxt(t)
    }
  }

  async function buscar() {
    const form = caja.current?.closest('form')
    const v = (n: string) => (form?.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement | null)
    const prov = v('province_id') as HTMLSelectElement | null
    const texto = [v('address')?.value, v('city')?.value, prov?.selectedOptions[0]?.value ? prov.selectedOptions[0].text : '', 'Argentina'].filter(Boolean).join(', ')
    if (!v('address')?.value && !v('city')?.value) return setAviso('Escribí la dirección y la ciudad primero.')
    setBuscando(true); setAviso('')
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&q=${encodeURIComponent(texto)}`, { headers: { 'Accept-Language': 'es' } })
      const [hit] = (await r.json()) as { lat: string; lon: string }[]
      if (!hit) setAviso('No encontramos esa dirección. Acercá el mapa y tocá donde está tu alojamiento.')
      else { marcar(await cargarLeaflet(), { lat: Number(hit.lat), lng: Number(hit.lon) }, true); setAviso('Revisá que el pin esté justo en tu alojamiento. Si no, arrastralo.') }
    } catch { setAviso('No pudimos buscar la dirección. Tocá el mapa donde está tu alojamiento.') }
    setBuscando(false)
  }

  function miUbicacion() {
    if (!navigator.geolocation) return setAviso('Tu navegador no comparte la ubicación.')
    navigator.geolocation.getCurrentPosition(
      async (p) => { marcar(await cargarLeaflet(), { lat: p.coords.latitude, lng: p.coords.longitude }, true); setAviso('Listo. Si no estás en el alojamiento, mové el pin.') },
      () => setAviso('No pudimos obtener tu ubicación. Tocá el mapa donde está tu alojamiento.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8 }}>
      <legend style={{ fontWeight: 700, marginBottom: 6 }}>Ubicación en el mapa</legend>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn chico linea" onClick={buscar} disabled={buscando}>{buscando ? 'Buscando…' : 'Buscar mi dirección'}</button>
        <button type="button" className="btn chico linea" onClick={miUbicacion}>Estoy en el alojamiento</button>
        {pos && <button type="button" className="btn chico linea" onClick={() => { setPos(null); pin.current?.remove(); pin.current = null }}>Quitar ubicación</button>}
      </div>
      <div ref={caja} role="application" aria-label="Mapa: tocá donde está tu alojamiento o arrastrá el pin" style={{ height: 320, borderRadius: 14, background: 'var(--gris)', zIndex: 0 }} />
      <p className="ayuda" aria-live="polite" style={{ margin: 0 }}>{aviso || 'Tocá el mapa donde está tu alojamiento o arrastrá el pin. Así te encuentran en el mapa de ANDÁ.'}</p>
      <div className="fila">
        <label>Latitud<input name="lat" inputMode="decimal" value={txt.lat} onChange={(e) => escribir({ ...txt, lat: e.target.value })} placeholder="-25.5972" /></label>
        <label>Longitud<input name="lng" inputMode="decimal" value={txt.lng} onChange={(e) => escribir({ ...txt, lng: e.target.value })} placeholder="-54.5786" /></label>
      </div>
    </fieldset>
  )
}
