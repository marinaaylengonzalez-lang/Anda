'use client'
import { useEffect, useState } from 'react'

type Aviso = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/** Ofrece instalar el panel como app. Android/Chrome: botón nativo. iPhone: cómo hacerlo desde Compartir. */
export default function InstalarApp() {
  const [evento, setEvento] = useState<Aviso | null>(null)
  const [modo, setModo] = useState<'nada' | 'boton' | 'ios' | 'menu'>('nada')

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
    const instalada = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone
    if (instalada) return
    const ua = navigator.userAgent
    const inicial = /iphone|ipad|ipod/i.test(ua) ? 'ios' : /android/i.test(ua) ? 'menu' : 'nada'
    const t = setTimeout(() => setModo((m) => (m === 'nada' ? inicial : m)), 0)
    const ofrecer = (e: Event) => { e.preventDefault(); setEvento(e as Aviso); setModo('boton') }
    const listo = () => setModo('nada')
    addEventListener('beforeinstallprompt', ofrecer)
    addEventListener('appinstalled', listo)
    return () => { clearTimeout(t); removeEventListener('beforeinstallprompt', ofrecer); removeEventListener('appinstalled', listo) }
  }, [])

  if (modo === 'nada') return null
  return (
    <section className="tarjeta instalar" aria-label="Instalar la app">
      <p><strong>Tené el panel como app en tu celular.</strong>{' '}
        {modo === 'ios' && 'En Safari tocá Compartir (el cuadrado con la flecha) y después «Agregar a inicio».'}
        {modo === 'menu' && 'Abrí el menú del navegador (los tres puntos) y elegí «Instalar app» o «Agregar a la pantalla principal».'}
        {modo === 'boton' && 'Se abre directo en Hoy, sin buscar la página.'}
      </p>
      {modo === 'boton' && evento && (
        <button className="btn" type="button" onClick={async () => { await evento.prompt(); await evento.userChoice; setEvento(null); setModo('nada') }}>Instalar la app</button>
      )}
    </section>
  )
}
