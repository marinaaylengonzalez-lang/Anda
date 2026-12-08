'use client'
import { useEffect } from 'react'
import { aPt } from '@/lib/panel-pt'

const ATRIBUTOS = ['placeholder', 'aria-label', 'title', 'alt']
const SALTEAR = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE'])

/** Pasa el panel al portugués en el navegador con el diccionario de lib/panel-pt.
 *  No toca lo que escribe la gente (campos, textos de huéspedes con translate="no") ni manda nada a ningún servicio. */
export default function TraducirPt() {
  useEffect(() => {
    const textoNodo = (n: Text) => {
      const p = n.parentElement
      if (!p || SALTEAR.has(p.tagName) || p.closest('[translate="no"],[contenteditable]')) return
      const t = aPt(n.data)
      if (t !== null && t !== n.data) n.data = t
    }
    const elemento = (e: Element) => {
      if (e.closest('[translate="no"]')) return
      for (const a of ATRIBUTOS) {
        const v = e.getAttribute(a)
        if (v) { const t = aPt(v); if (t !== null && t !== v) e.setAttribute(a, t) }
      }
    }
    const recorrer = (raiz: Node) => {
      if (raiz.nodeType === Node.TEXT_NODE) return textoNodo(raiz as Text)
      if (raiz.nodeType !== Node.ELEMENT_NODE) return
      elemento(raiz as Element)
      const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
      for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === Node.TEXT_NODE ? textoNodo(n as Text) : elemento(n as Element)
    }
    recorrer(document.body)
    document.documentElement.classList.add('pt-listo')
    // Lo que aparece después (mensajes, listas que se abren) también se traduce
    const obs = new MutationObserver((cambios) => {
      for (const c of cambios) {
        if (c.type === 'characterData') textoNodo(c.target as Text)
        else if (c.type === 'attributes') elemento(c.target as Element)
        else c.addedNodes.forEach(recorrer)
      }
    })
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS })
    // Las confirmaciones ("¿Borrar esta foto?") son ventanas del navegador
    const confirmar = window.confirm
    window.confirm = (m?: string) => confirmar.call(window, m ? aPt(m) ?? m : m)
    return () => { obs.disconnect(); window.confirm = confirmar }
  }, [])
  return null
}
