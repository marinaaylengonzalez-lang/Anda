'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

type Mensaje = { de: 'yo' | 'ia'; texto: string }
type Fase = 'quieto' | 'escuchando' | 'pensando' | 'hablando'
// Reconocimiento de voz del navegador (Chrome, Edge, Safari). En Firefox no existe: queda el chat escrito.
type Reconocedor = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }

const ESTADO: Record<Fase, string> = { quieto: 'Tocá el micrófono y hablá', escuchando: 'Te escucho…', pensando: 'Pensando…', hablando: 'Hablando… tocá para interrumpir' }

/** Conversación por voz (o escrita) con el asistente que arma la ficha del alojamiento. */
export default function AsistenteVoz({ lang, inicial }: {
  lang: 'es-AR' | 'pt-BR'
  inicial: { mensajes: Mensaje[]; porcentaje: number; faltan: string[] }
}) {
  const [mensajes, setMensajes] = useState(inicial.mensajes)
  const [avance, setAvance] = useState({ porcentaje: inicial.porcentaje, faltan: inicial.faltan })
  const [fase, setFase] = useState<Fase>('quieto')
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [hayVoz, setHayVoz] = useState(false)
  const [leer, setLeer] = useState(true)
  const rec = useRef<Reconocedor | null>(null)
  const manosLibres = useRef(false) // si empezó con el micrófono, después de cada respuesta vuelve a escuchar
  const lista = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
    setHayVoz(!!(w.SpeechRecognition || w.webkitSpeechRecognition))
    return () => { rec.current?.abort(); window.speechSynthesis?.cancel() }
  }, [])
  useEffect(() => { lista.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }) }, [mensajes])

  function hablar(t: string) {
    const s = window.speechSynthesis
    if (!leer || !s) { setFase('quieto'); if (manosLibres.current) escuchar(); return }
    s.cancel()
    const u = new SpeechSynthesisUtterance(t)
    u.lang = lang
    const voces = s.getVoices()
    u.voice = voces.find((v) => v.lang === lang) ?? voces.find((v) => v.lang.startsWith(lang.slice(0, 2))) ?? null
    u.onend = () => { setFase('quieto'); if (manosLibres.current) escuchar() }
    u.onerror = () => setFase('quieto')
    setFase('hablando')
    s.speak(u)
  }

  async function enviar(dicho: string, nueva = false) {
    setError(''); setTexto(''); setFase('pensando')
    if (dicho) setMensajes((m) => [...m, { de: 'yo', texto: dicho }])
    try {
      const r = await fetch('/api/asistente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: dicho, nueva }) })
      const j = await r.json().catch(() => ({ error: 'Se cerró tu sesión. Volvé a ingresar.' }))
      if (!r.ok) { setError(j.error ?? 'No pudimos responder. Probá de nuevo.'); setFase('quieto'); manosLibres.current = false; return }
      setMensajes((m) => [...(nueva ? [] : m), { de: 'ia', texto: j.texto }])
      setAvance({ porcentaje: j.porcentaje, faltan: j.faltan })
      hablar(j.texto)
    } catch {
      setError('Sin conexión. Lo que dijiste antes quedó guardado; probá de nuevo.'); setFase('quieto'); manosLibres.current = false
    }
  }

  function escuchar() {
    const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor }
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!R) return
    window.speechSynthesis?.cancel()
    const r = new R()
    r.lang = lang; r.interimResults = true; r.continuous = false
    let final = ''
    r.onresult = (e) => {
      let parcial = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript
        else parcial += e.results[i][0].transcript
      }
      setTexto((final + parcial).trim())
    }
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { setError('Permití el uso del micrófono en tu navegador, o escribí tus respuestas.'); manosLibres.current = false }
    }
    r.onend = () => {
      rec.current = null
      const dicho = final.trim()
      if (dicho) enviar(dicho)
      else { setFase('quieto'); manosLibres.current = false }
    }
    rec.current = r
    manosLibres.current = true
    setFase('escuchando')
    r.start()
  }

  function microfono() {
    if (fase === 'escuchando') { manosLibres.current = false; rec.current?.stop(); return }
    if (fase === 'pensando') return
    escuchar() // si estaba hablando, la interrumpe
  }

  const vacio = mensajes.length === 0
  return (
    <section className="asistente tarjeta" aria-labelledby="titulo-asistente">
      <h1 id="titulo-asistente" className="titulo" style={{ fontSize: 30, margin: 0 }}>Creá tu alojamiento hablando</h1>
      <p style={{ margin: 0 }}>Contale al asistente cómo es tu alojamiento, como se lo contarías a un huésped. Nada se publica hasta que vos lo revises.</p>

      <div className="avance">
        <label htmlFor="avance-ficha">Ficha completa: {avance.porcentaje}%</label>
        <progress id="avance-ficha" max={100} value={avance.porcentaje} />
        {avance.faltan.length > 0 && <p className="chica" style={{ margin: 0 }}>Falta: {avance.faltan.join(', ')}.</p>}
      </div>

      <ol className="charla" ref={lista} role="log" aria-live="polite" aria-label="Conversación">
        {mensajes.map((m, i) => <li key={i} className={m.de}><span className="sr">{m.de === 'yo' ? 'Vos:' : 'Asistente:'} </span>{m.texto}</li>)}
      </ol>

      <div className="mic-zona">
        {vacio ? (
          <button className="btn ambar" type="button" onClick={() => { manosLibres.current = hayVoz; enviar('') }} disabled={fase === 'pensando'}>Empezar</button>
        ) : hayVoz ? (
          <button type="button" className={`mic ${fase}`} onClick={microfono} aria-pressed={fase === 'escuchando'} disabled={fase === 'pensando'}
            aria-label={fase === 'escuchando' ? 'Dejar de escuchar' : fase === 'hablando' ? 'Interrumpir y hablar' : 'Hablar'}>
            <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" /></svg>
          </button>
        ) : null}
        <div className={`ondas ${fase === 'escuchando' || fase === 'hablando' ? 'activas' : ''}`} aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <p className="chica" role="status" style={{ margin: 0 }}>{vacio ? 'Tocá Empezar: el asistente te va a ir preguntando.' : hayVoz ? ESTADO[fase] : 'Tu navegador no permite dictar: escribí tus respuestas.'}</p>
      </div>

      {error && <p className="aviso error" role="alert">{error}</p>}

      {!vacio && (
        <form className="fila-chat" onSubmit={(e) => { e.preventDefault(); if (texto.trim() && fase !== 'pensando') { manosLibres.current = false; enviar(texto.trim()) } }}>
          <label className="sr" htmlFor="texto-asistente">Escribí tu respuesta</label>
          <input id="texto-asistente" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1500} placeholder="También podés escribir acá" autoComplete="off" />
          <button className="btn oscuro chico" type="submit" disabled={fase === 'pensando' || !texto.trim()}>Enviar</button>
        </form>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        {!vacio && <Link className="btn oscuro" href="/business/crear-con-ia?revisar=1">Revisar y guardar</Link>}
        <label className="check"><input type="checkbox" checked={leer} onChange={(e) => { setLeer(e.target.checked); if (!e.target.checked) window.speechSynthesis?.cancel() }} /> Leer las respuestas en voz alta</label>
        {!vacio && <button className="btn linea chico" type="button" onClick={() => { if (window.confirm('¿Empezar de nuevo? Se borra esta conversación (tu ficha guardada no cambia).')) { manosLibres.current = false; enviar('', true) } }}>Empezar de nuevo</button>}
      </div>
    </section>
  )
}
