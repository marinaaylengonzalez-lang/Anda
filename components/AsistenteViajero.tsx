'use client'
import { useEffect, useRef, useState } from 'react'
import BuscarIA from './BuscarIA'
import { traductor, type Idioma } from '@/lib/idioma-textos'

/** Botón flotante para viajeros (abajo a la derecha): abre el buscador con IA en una ventanita. */
export default function AsistenteViajero({ l = 'es' }: { l?: Idioma }) {
  const t = traductor(l)
  const [abierto, setAbierto] = useState(false)
  const boton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!abierto) return
    document.getElementById('pedido-ia')?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus() } }
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc)
  }, [abierto])
  return (
    <>
      <button ref={boton} type="button" className="asistente-fab" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto} aria-controls="asistente-viajero">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M12 2 9.5 8.5 3 11l6.5 2.5L12 20l2.5-6.5L21 11l-6.5-2.5zM19 15l-1 2.5-2.5 1 2.5 1 1 2.5 1-2.5 2.5-1-2.5-1z" /></svg>
        <span>{abierto ? t({ es: 'Cerrar', en: 'Close', pt: 'Fechar' }) : t({ es: 'Buscá con IA', en: 'Search with AI', pt: 'Busque com IA' })}</span>
      </button>
      {/* Siempre montado (oculto si está cerrado) para no perder la conversación al cerrarlo */}
      <section id="asistente-viajero" className="asistente-hoja" role="dialog" aria-modal="false" aria-labelledby="asistente-viajero-t" hidden={!abierto}>
        <header>
          <h2 id="asistente-viajero-t">{t({ es: 'Tu asistente de viaje', en: 'Your travel assistant', pt: 'Seu assistente de viagem' })}</h2>
          <button type="button" className="cerrar" onClick={() => { setAbierto(false); boton.current?.focus() }} aria-label={t({ es: 'Cerrar', en: 'Close', pt: 'Fechar' })}>×</button>
        </header>
        <div style={{ overflowY: 'auto', minHeight: 0 }}><BuscarIA l={l} compacto /></div>
      </section>
    </>
  )
}
