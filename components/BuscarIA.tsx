'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import TarjetaAlojamiento, { type Resultado } from './TarjetaAlojamiento'
import { dinero } from '@/lib/formato'
import { traductor, type Idioma } from '@/lib/idioma-textos'

type Mensaje = { de: 'yo' | 'ia'; texto: string }
type Reconocedor = { lang: string; interimResults: boolean; start(): void; stop(): void
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }
const VOZ: Record<Idioma, string> = { es: 'es-AR', en: 'en-US', pt: 'pt-BR' }

/** Buscador con IA para viajeros: pedido en palabras (escrito o dictado) → alojamientos reales de RentalMundo. */
export default function BuscarIA({ l = 'es', compacto = false }: { l?: Idioma; compacto?: boolean }) {
  const t = traductor(l)
  const [texto, setTexto] = useState('')
  const [charla, setCharla] = useState<Mensaje[]>([])
  const [res, setRes] = useState<{ resultados: Resultado[]; consulta: string; verTodos?: string } | null>(null)
  const [cargando, setCargando] = useState(false)
  const [escuchando, setEscuchando] = useState(false)
  const [error, setError] = useState('')
  const rec = useRef<Reconocedor | null>(null)

  async function buscar(pedido: string) {
    if (pedido.trim().length < 3 || cargando) return
    setCargando(true); setError(''); setTexto('')
    try {
      const r = await fetch('/api/buscar-ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: pedido, historial: charla, l }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setError(j.error ?? t({ es: 'No pude buscar ahora.', en: 'I couldn’t search right now.', pt: 'Não consegui buscar agora.' })); return }
      setCharla((c) => [...c, { de: 'yo' as const, texto: pedido }, { de: 'ia' as const, texto: j.texto || '' }].slice(-6))
      if (j.resultados?.length || j.verTodos) setRes({ resultados: j.resultados ?? [], consulta: j.consulta ?? '', verTodos: j.verTodos })
    } catch {
      setError(t({ es: 'Sin conexión. Probá de nuevo.', en: 'No connection. Try again.', pt: 'Sem conexão. Tente de novo.' }))
    } finally { setCargando(false) }
  }

  function dictar() {
    if (escuchando) { rec.current?.stop(); return }
    const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor }
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!R) { setError(t({ es: 'Tu navegador no permite dictar. Escribilo.', en: 'Your browser can’t dictate. Please type it.', pt: 'Seu navegador não permite ditar. Escreva.' })); return }
    const r = new R(); r.lang = VOZ[l]; r.interimResults = true
    let dicho = ''
    r.onresult = (e) => { dicho = Array.from(e.results).map((x) => x[0].transcript).join(''); setTexto(dicho) }
    r.onend = () => { setEscuchando(false); rec.current = null; if (dicho.trim()) buscar(dicho) }
    r.onerror = () => setEscuchando(false)
    rec.current = r; setEscuchando(true); r.start()
  }

  const ultima = charla.at(-1)
  return (
    <section className={`buscar-ia${compacto ? '' : ' tarjeta'}`} aria-label={t({ es: 'Buscar con IA', en: 'Search with AI', pt: 'Buscar com IA' })}>
      {!compacto && <h2 className="subtitulo" style={{ margin: 0 }}>{t({ es: 'Pedíselo a la IA', en: 'Ask our AI', pt: 'Peça para a IA' })}</h2>}
      <form className="fila-chat" role="search" onSubmit={(e) => { e.preventDefault(); buscar(texto) }}>
        <label className="sr" htmlFor="pedido-ia">{t({ es: 'Qué buscás', en: 'What are you looking for', pt: 'O que você procura' })}</label>
        <input id="pedido-ia" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} autoComplete="off"
          placeholder={t({ es: 'Ej.: algo frente al mar en Floripa del 10 al 15 de enero, para 4, lo más barato', en: 'E.g. beachfront in Florianópolis Jan 10–15 for 4, cheapest first', pt: 'Ex.: cabana com piscina em Bariloche para 4 em julho, a mais barata' })} />
        <button className={`btn linea chico${escuchando ? ' grabando' : ''}`} type="button" onClick={dictar} aria-pressed={escuchando}
          aria-label={escuchando ? t({ es: 'Dejar de dictar', en: 'Stop dictation', pt: 'Parar de ditar' }) : t({ es: 'Dictar', en: 'Dictate', pt: 'Ditar' })}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" /></svg>
        </button>
        <button className="btn oscuro chico" type="submit" disabled={cargando || texto.trim().length < 3}>{cargando ? t({ es: 'Buscando…', en: 'Searching…', pt: 'Buscando…' }) : t({ es: 'Buscar', en: 'Search', pt: 'Buscar' })}</button>
      </form>
      <p className="chica" style={{ margin: 0 }}>{t({ es: 'Te muestra solo alojamientos reales de RentalMundo. Revisá precio y disponibilidad en cada ficha.', en: 'It only shows real RentalMundo listings. Check price and availability on each page.', pt: 'Mostra apenas hospedagens reais do RentalMundo. Confira preço e disponibilidade em cada página.' })}</p>
      <div aria-live="polite">
        {error && <p className="aviso error" role="alert">{error}</p>}
        {compacto ? charla.filter((m) => m.texto).map((m, i) => <p key={i} className={m.de === 'ia' ? 'respuesta-ia' : 'pedido-ia'}>{m.texto}</p>)
          : ultima?.texto && <p className="respuesta-ia">{ultima.texto}</p>}
      </div>
      {compacto && res && res.resultados.length > 0 && (
        <ul className="resultados-ia">{res.resultados.map((a) => (
          <li key={a.slug}><a href={`/alojamiento/${a.slug}${res.consulta}`}><strong>{a.name}</strong><small>{[a.type_name, a.city].filter(Boolean).join(' · ')}{a.desde_ars != null ? ` · ${t({ es: 'desde', en: 'from', pt: 'a partir de' })} ${dinero(a.desde_ars, a.moneda)}` : ''}</small></a></li>
        ))}</ul>
      )}
      {!compacto && res && res.resultados.length > 0 && (
        <div className="grilla">{res.resultados.map((a) => <TarjetaAlojamiento key={a.slug} a={a} consulta={res.consulta} l={l} />)}</div>
      )}
      {res?.verTodos && <Link href={res.verTodos}>{t({ es: 'Ver todos los resultados con estos filtros', en: 'See all results with these filters', pt: 'Ver todos os resultados com estes filtros' })}</Link>}
    </section>
  )
}
