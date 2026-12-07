'use client'
import Image from 'next/image'
import { useRef, useState } from 'react'

type Foto = { src: string; alt: string }

/** Galería de la ficha: foto grande + miniaturas; al tocar se abre a pantalla completa y se desliza con el dedo o las flechas. */
export default function Galeria({ fotos, textos }: { fotos: Foto[]; textos: { ver: string; cerrar: string; anterior: string; siguiente: string; de: string } }) {
  const hoja = useRef<HTMLDialogElement>(null)
  const pista = useRef<HTMLDivElement>(null)
  const [actual, setActual] = useState(0)
  const ir = (i: number) => {
    const n = (i + fotos.length) % fotos.length
    pista.current?.children[n]?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' })
    setActual(n)
  }
  const abrir = (i: number) => { hoja.current?.showModal(); requestAnimationFrame(() => { pista.current?.children[i]?.scrollIntoView({ inline: 'start', block: 'nearest' }); setActual(i) }) }
  const alDeslizar = () => { const p = pista.current; if (p) setActual(Math.round(p.scrollLeft / p.clientWidth)) }

  return (
    <>
      <div className={`galeria-ficha n${Math.min(fotos.length, 5)}`}>
        {fotos.slice(0, 5).map((f, i) => (
          <button key={f.src} type="button" className={i === 0 ? 'principal' : undefined} onClick={() => abrir(i)} aria-label={`${textos.ver} · ${i + 1} ${textos.de} ${fotos.length}`}>
            <Image src={f.src} alt={f.alt} fill sizes={i === 0 ? '(max-width: 760px) 100vw, 60vw' : '(max-width: 760px) 50vw, 20vw'} priority={i === 0} style={{ objectFit: 'cover' }} />
          </button>
        ))}
        {fotos.length > 1 && <button type="button" className="btn linea chico ver-todas" onClick={() => abrir(0)}>{textos.ver} ({fotos.length})</button>}
      </div>
      <dialog ref={hoja} className="visor" aria-label={textos.ver}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') ir(actual + 1); if (e.key === 'ArrowLeft') ir(actual - 1) }}
        onClick={(e) => { if (e.target === hoja.current) hoja.current?.close() }}>
        <div className="visor-cab">
          <span aria-live="polite">{actual + 1} {textos.de} {fotos.length}</span>
          <button type="button" className="cerrar" onClick={() => hoja.current?.close()} aria-label={textos.cerrar}>✕</button>
        </div>
        <div className="visor-pista" ref={pista} onScroll={alDeslizar}>
          {fotos.map((f) => <figure key={f.src}><Image src={f.src} alt={f.alt} fill sizes="100vw" style={{ objectFit: 'contain' }} /></figure>)}
        </div>
        {fotos.length > 1 && <>
          <button type="button" className="visor-flecha izq" onClick={() => ir(actual - 1)} aria-label={textos.anterior}>‹</button>
          <button type="button" className="visor-flecha der" onClick={() => ir(actual + 1)} aria-label={textos.siguiente}>›</button>
        </>}
      </dialog>
    </>
  )
}
