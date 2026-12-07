/** Mientras carga una página: un esqueleto simple, para que nunca se vea en blanco. */
export default function Cargando() {
  return (
    <div className="cargando" role="status" aria-live="polite">
      <span className="sr">Cargando…</span>
      <span style={{ width: '40%', height: 36 }} /><span style={{ width: '70%' }} /><span style={{ width: '55%' }} />
      <span style={{ height: 220, borderRadius: 16 }} />
    </div>
  )
}
