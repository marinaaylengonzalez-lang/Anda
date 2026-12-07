'use client'
import Link from 'next/link'

/** Si algo falla al cargar, se explica qué hacer en lugar de mostrar una pantalla rota. */
export default function ErrorPagina({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="contenido" tabIndex={-1} className="banda">
      <div className="vacio ancho" role="alert">
        <h1 className="titulo">No pudimos cargar esta página</h1>
        <p>Puede ser un problema de conexión o algo de nuestro lado. Probá de nuevo; si sigue pasando, volvé al inicio.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button className="btn" type="button" onClick={reset}>Probar de nuevo</button>
          <Link className="btn linea" href="/">Ir al inicio</Link>
        </div>
      </div>
    </main>
  )
}
