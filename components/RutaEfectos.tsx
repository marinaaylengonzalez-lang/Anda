'use client'
import { useEffect, useRef } from 'react'

/**
 * Movimiento de "La ruta": la sección queda fija mientras bajás, la línea se dibuja,
 * cambia la parada (color, palabra gigante, postal) y la postal se da vuelta.
 * Con movimiento reducido no hace nada: la sección queda como lista de postales.
 */
export default function RutaEfectos() {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const sec = ref.current?.closest<HTMLElement>('.ruta')
    if (!sec || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const esc = sec.querySelector<HTMLElement>('.ruta-escenario')!
    const paradas = [...sec.querySelectorAll<HTMLElement>('.parada')]
    const botones = [...sec.querySelectorAll<HTMLButtonElement>('.ruta-puntos button')]
    const trazo = sec.querySelector<SVGPathElement>('.ruta-trazo')!
    const N = paradas.length
    sec.classList.add('activa')

    // palabra gigante letra por letra (texto propio del componente)
    const originales = new Map<HTMLElement, string>()
    sec.querySelectorAll<HTMLElement>('.parada-gigante').forEach((g) => {
      originales.set(g, g.textContent ?? '')
      const letras = [...(g.textContent ?? '')]
      g.textContent = ''
      letras.forEach((c, i) => { const s = document.createElement('i'); s.textContent = c; s.style.setProperty('--i', String(i)); g.append(s) })
    })

    const pin = sec.querySelector<SVGCircleElement>('.ruta-pin')!
    const largo = trazo.getTotalLength()
    let actual = -1, px = 0, py = 0, tx = 0, ty = 0, visible = false, cuadro = 0

    const poner = (i: number) => {
      if (i === actual) return
      actual = i
      paradas.forEach((p, k) => { p.classList.toggle('on', k === i); p.classList.toggle('pasada', k < i) })
      botones.forEach((b, k) => b.setAttribute('aria-current', k === i ? 'step' : 'false'))
      const p = paradas[i]
      esc.style.setProperty('--r-bg', p.dataset.bg!)
      esc.style.setProperty('--r-fg', p.dataset.fg!)
      esc.style.setProperty('--r-ac', p.dataset.ac!)
    }

    const paso = () => {
      cuadro = 0
      const r = sec.getBoundingClientRect()
      const total = r.height - innerHeight
      const prog = Math.min(1, Math.max(0, -r.top / total))
      const x = Math.min(prog * N, N - 0.001)
      const i = Math.floor(x), lp = x - i
      poner(i)
      trazo.style.strokeDashoffset = `${(1 - prog).toFixed(4)}`
      const punto = trazo.getPointAtLength(largo * prog)
      pin.setAttribute('cx', punto.x.toFixed(1)); pin.setAttribute('cy', punto.y.toFixed(1))
      esc.style.setProperty('--lp', lp.toFixed(3))
      // la postal se da vuelta en la mitad de cada parada
      const k = Math.min(1, Math.max(0, (lp - 0.38) / 0.24))
      const giro = k * k * (3 - 2 * k) * 180
      paradas[i].style.setProperty('--giro', `${giro.toFixed(1)}deg`)
      px += (tx - px) * 0.08; py += (ty - py) * 0.08
      esc.style.setProperty('--mx', px.toFixed(3))
      esc.style.setProperty('--my', py.toFixed(3))
      if (visible) cuadro = requestAnimationFrame(paso)
    }

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !cuadro) cuadro = requestAnimationFrame(paso)
    })
    io.observe(sec)

    const mover = (e: PointerEvent) => { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2 }
    const fino = matchMedia('(pointer: fine)').matches
    if (fino) addEventListener('pointermove', mover, { passive: true })

    const irA = (i: number) => {
      const y = sec.offsetTop + (sec.offsetHeight - innerHeight) * ((i + 0.3) / N)
      scrollTo({ top: y, behavior: 'smooth' })
    }
    const clics = botones.map((b, i) => { const f = () => irA(i); b.addEventListener('click', f); return () => b.removeEventListener('click', f) })
    // con teclado: si el foco entra a una parada que no se ve, la trae
    const foco = (e: FocusEvent) => {
      const p = (e.target as HTMLElement).closest<HTMLElement>('.parada')
      if (p && !p.classList.contains('on')) irA(Number(p.dataset.i))
    }
    sec.addEventListener('focusin', foco)
    paso()

    return () => {
      io.disconnect(); cancelAnimationFrame(cuadro); visible = false
      if (fino) removeEventListener('pointermove', mover)
      clics.forEach((f) => f()); sec.removeEventListener('focusin', foco)
      originales.forEach((txt, g) => { g.textContent = txt })
      sec.classList.remove('activa')
    }
  }, [])

  return <span ref={ref} hidden />
}
