'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

type Mensaje = { de: 'yo' | 'ia'; texto: string; cambios?: string[] }
type Reconocedor = { lang: string; interimResults: boolean; start(): void; stop(): void
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }

const SUGERENCIAS = ['¿Por qué no aparece mi alojamiento?', 'Bloqueá del 24 al 26 de diciembre', 'Subí 20 % el precio en enero', 'Cargá una reserva de WhatsApp']

/** Botón flotante del panel: abre el asistente, que responde y hace los cambios. Después de cada cambio refresca la pantalla. */
export default function AsistentePanel({ pt = false }: { pt?: boolean }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [mensajes, setMensajes] = useState<Mensaje[] | null>(null)
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const [escuchando, setEscuchando] = useState(false)
  const [error, setError] = useState('')
  const rec = useRef<Reconocedor | null>(null)
  const lista = useRef<HTMLOListElement>(null)
  const campo = useRef<HTMLTextAreaElement>(null)
  const boton = useRef<HTMLButtonElement>(null)

  // Al abrir por primera vez se trae la conversación guardada
  useEffect(() => {
    if (!abierto || mensajes) return
    fetch('/api/asistente-panel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then((r) => r.json()).then((j) => setMensajes(j.mensajes ?? [])).catch(() => setMensajes([]))
  }, [abierto, mensajes])
  useEffect(() => { if (abierto) campo.current?.focus() }, [abierto])
  useEffect(() => { lista.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }) }, [mensajes, pensando])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && abierto) { setAbierto(false); boton.current?.focus() } }
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc)
  }, [abierto])

  async function enviar(pedido: string) {
    const p = pedido.trim()
    if (!p || pensando) return
    setError(''); setTexto(''); setPensando(true)
    setMensajes((m) => [...(m ?? []), { de: 'yo', texto: p }])
    try {
      const r = await fetch('/api/asistente-panel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: p }) })
      const j = await r.json().catch(() => ({ error: 'Se cerró tu sesión. Volvé a ingresar.' }))
      if (!r.ok) { setError(j.error ?? 'No pude responder. Probá de nuevo.'); return }
      setMensajes((m) => [...(m ?? []), { de: 'ia', texto: j.texto, cambios: j.cambios }])
      if (j.cambios?.length) router.refresh() // la pantalla de atrás muestra los cambios al instante
    } catch {
      setError('Sin conexión. Probá de nuevo.')
    } finally { setPensando(false) }
  }

  function dictar() {
    if (escuchando) { rec.current?.stop(); return }
    const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor }
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!R) { setError('Tu navegador no permite dictar: escribilo.'); return }
    const r = new R(); r.lang = pt ? 'pt-BR' : 'es-AR'; r.interimResults = true
    let dicho = ''
    r.onresult = (e) => { dicho = Array.from(e.results).map((x) => x[0].transcript).join(''); setTexto(dicho) }
    r.onend = () => { setEscuchando(false); rec.current = null; if (dicho.trim()) enviar(dicho) }
    r.onerror = () => setEscuchando(false)
    rec.current = r; setEscuchando(true); r.start()
  }

  async function nueva() {
    await fetch('/api/asistente-panel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nueva: true }) }).catch(() => null)
    setMensajes([]); setError('')
  }

  return (
    <>
      <button ref={boton} type="button" className="asistente-fab" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto} aria-controls="asistente-panel">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M12 2 9.5 8.5 3 11l6.5 2.5L12 20l2.5-6.5L21 11l-6.5-2.5zM19 15l-1 2.5-2.5 1 2.5 1 1 2.5 1-2.5 2.5-1-2.5-1z" /></svg>
        <span>{abierto ? 'Cerrar' : 'Asistente'}</span>
      </button>
      {abierto && (
        <section id="asistente-panel" className="asistente-hoja" role="dialog" aria-modal="false" aria-labelledby="asistente-titulo">
          <header>
            <h2 id="asistente-titulo">Asistente RentalMundo</h2>
            <div>
              {!!mensajes?.length && <button type="button" className="btn linea chico" onClick={nueva}>Nueva charla</button>}
              <button type="button" className="cerrar" onClick={() => { setAbierto(false); boton.current?.focus() }} aria-label="Cerrar el asistente">×</button>
            </div>
          </header>
          <ol ref={lista} className="charla" role="log" aria-live="polite" aria-label="Conversación con el asistente">
            {mensajes?.length === 0 && <li className="ia">Hola. Preguntame lo que quieras del panel o pedime un cambio: precios, fechas, tu ficha, reservas. Lo hago directo y te cuento qué cambié.</li>}
            {mensajes?.map((m, i) => (
              <li key={i} className={m.de}>
                <span className="sr">{m.de === 'yo' ? 'Vos:' : 'Asistente:'} </span>{m.texto}
                {!!m.cambios?.length && <span className="cambios">✓ {m.cambios.join(' · ')}</span>}
              </li>
            ))}
            {pensando && <li className="ia pensando" aria-label="El asistente está pensando"><i /><i /><i /></li>}
          </ol>
          {mensajes?.length === 0 && (
            <div className="sugerencias">{SUGERENCIAS.map((s) => <button key={s} type="button" className="btn linea chico" onClick={() => enviar(s)}>{s}</button>)}</div>
          )}
          {error && <p className="aviso error" role="alert" style={{ margin: 0 }}>{error}</p>}
          <form className="fila-chat" onSubmit={(e) => { e.preventDefault(); enviar(texto) }}>
            <label className="sr" htmlFor="asistente-texto">Escribile al asistente</label>
            <textarea ref={campo} id="asistente-texto" rows={2} value={texto} maxLength={1500} placeholder="Ej.: cerrá la cabaña 2 este finde"
              onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(texto) } }} />
            <div style={{ display: 'grid', gap: 6 }}>
              <button type="button" className={`btn linea chico${escuchando ? ' grabando' : ''}`} onClick={dictar} aria-pressed={escuchando} aria-label={escuchando ? 'Dejar de dictar' : 'Dictar'}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" /></svg>
              </button>
              <button type="submit" className="btn oscuro chico" disabled={pensando || !texto.trim()}>Enviar</button>
            </div>
          </form>
          <p className="chica" style={{ margin: 0 }}>Hace los cambios en tu cuenta. Antes de cancelar reservas o despublicar te pide confirmación.</p>
        </section>
      )}
    </>
  )
}
