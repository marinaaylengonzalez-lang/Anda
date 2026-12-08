'use client'
import { useEffect } from 'react'

/**
 * Efectos de las escenas: cambia la paleta del fondo según la sección visible,
 * mueve las capas con parallax y la inclina con el mouse. Todo se apaga con movimiento reducido.
 */
export default function Escenas() {
  useEffect(() => {
    const body = document.body
    body.classList.add('con-escenas')
    const pintar = (el: HTMLElement) => {
      body.style.setProperty('--bg', el.dataset.bg!)
      body.style.setProperty('--fg', el.dataset.fg!)
    }
    const secciones = [...document.querySelectorAll<HTMLElement>('[data-bg]')]
    if (secciones[0]) pintar(secciones[0])
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && pintar(e.target as HTMLElement)), { rootMargin: '-45% 0px -45% 0px' })
    secciones.forEach((s) => io.observe(s))

    const limpiar: (() => void)[] = [() => io.disconnect()]
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // las piezas marcadas con data-aparecer entran al llegar a la pantalla (una sola vez)
      const aparecen = [...document.querySelectorAll<HTMLElement>('[data-aparecer]')]
      if (aparecen.length) {
        body.classList.add('con-aparecer')
        const vista = new IntersectionObserver((es) => es.forEach((e) => {
          if (e.isIntersecting) { e.target.classList.add('visto'); vista.unobserve(e.target) }
        }), { rootMargin: '0px 0px -10% 0px' })
        aparecen.forEach((el) => vista.observe(el))
        limpiar.push(() => { vista.disconnect(); body.classList.remove('con-aparecer'); aparecen.forEach((el) => el.classList.remove('visto')) })
      }

      const chico = matchMedia('(max-width: 760px)')
      const capas = [...document.querySelectorAll<HTMLElement>('.escena [data-v]')]
      let pedido = false
      const mover = () => {
        pedido = false
        const vh = innerHeight, k = chico.matches ? 90 : 220
        for (const el of capas) {
          const r = el.closest('.escena')!.getBoundingClientRect()
          if (r.bottom < -100 || r.top > vh + 100) continue
          el.style.translate = `0 ${(((r.top + r.height / 2 - vh / 2) / vh) * Number(el.dataset.v) * k).toFixed(1)}px`
        }
      }
      const alScroll = () => { if (!pedido) { pedido = true; requestAnimationFrame(mover) } }
      addEventListener('scroll', alScroll, { passive: true })
      addEventListener('resize', mover)
      mover()
      limpiar.push(() => { removeEventListener('scroll', alScroll); removeEventListener('resize', mover) })

      if (matchMedia('(pointer: fine)').matches) {
        document.querySelectorAll<HTMLElement>('.escena').forEach((sec) => {
          const obj = sec.querySelector<HTMLElement>('.objeto')
          if (!obj) return
          const enMovimiento = (e: PointerEvent) => {
            const r = sec.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
            obj.style.transform = `perspective(1100px) rotateY(${(x * 12).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg)`
          }
          const salir = () => { obj.style.transform = '' }
          sec.addEventListener('pointermove', enMovimiento)
          sec.addEventListener('pointerleave', salir)
          limpiar.push(() => { sec.removeEventListener('pointermove', enMovimiento); sec.removeEventListener('pointerleave', salir) })
        })
      }
    }
    return () => { limpiar.forEach((f) => f()); body.classList.remove('con-escenas'); body.style.removeProperty('--bg'); body.style.removeProperty('--fg') }
  }, [])
  return null
}
