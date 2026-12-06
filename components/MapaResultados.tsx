'use client'
import { useEffect, useRef, useState } from 'react'
import { cargarLeaflet, type L } from '@/lib/leaflet'

export type Punto = { slug: string; name: string; lat: number; lng: number; precio: string | null; href: string }

/** Mapa del buscador: un pin con el precio por alojamiento. Los textos se cargan como texto, nunca como HTML. */
export default function MapaResultados({ puntos, textoVer, textoError }: { puntos: Punto[]; textoVer: string; textoError: string }) {
  const caja = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let mapa: L = null
    let vivo = true
    cargarLeaflet().then((Lf) => {
      if (!vivo || !caja.current) return
      mapa = Lf.map(caja.current, { scrollWheelZoom: false })
      Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa)
      const marcas = puntos.map((p) => {
        const etiqueta = document.createElement('span')
        etiqueta.className = 'pin-precio'
        etiqueta.textContent = p.precio ?? '•'
        const popup = document.createElement('div')
        const nombre = document.createElement('strong')
        nombre.textContent = p.name
        const link = Object.assign(document.createElement('a'), { href: p.href, textContent: textoVer })
        popup.append(nombre, document.createElement('br'), link)
        return Lf.marker([p.lat, p.lng], {
          title: p.name, alt: p.name, keyboard: true,
          icon: Lf.divIcon({ className: 'pin-caja', html: etiqueta, iconSize: null }),
        }).bindPopup(popup).addTo(mapa)
      })
      if (marcas.length) mapa.fitBounds(Lf.featureGroup(marcas).getBounds().pad(0.2), { maxZoom: 14 })
    }).catch(() => setError(true))
    return () => { vivo = false; mapa?.remove() }
  }, [puntos, textoVer])

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div ref={caja} className="mapa-resultados" role="region" aria-label="Mapa de alojamientos" />
      {error && <p className="aviso error" role="alert">{textoError}</p>}
    </div>
  )
}
