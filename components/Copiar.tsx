'use client'
import { useState } from 'react'

/** Campo de solo lectura con botón para copiar (enlaces de calendario, etc.). */
export default function Copiar({ texto }: { texto: string }) {
  const [hecho, setHecho] = useState(false)
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input readOnly value={texto} aria-label="Enlace" onFocus={(e) => e.currentTarget.select()} style={{ flex: 1, minWidth: 0 }} />
      <button type="button" className="btn chico linea" onClick={async () => { try { await navigator.clipboard.writeText(texto); setHecho(true); setTimeout(() => setHecho(false), 2000) } catch { /* el usuario puede copiar a mano */ } }}>
        {hecho ? 'Copiado' : 'Copiar'}
      </button>
      <span className="sr" aria-live="polite">{hecho ? 'Enlace copiado' : ''}</span>
    </div>
  )
}
