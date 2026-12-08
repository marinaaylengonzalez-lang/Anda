'use client'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import type { Estado } from '@/lib/errores'

function Enviar({ texto, clase }: { texto: string; clase?: string }) {
  const { pending } = useFormStatus()
  return (
    <button className={`btn ${clase ?? 'oscuro'}`} type="submit" disabled={pending}>
      {pending ? 'Guardando…' : texto}
    </button>
  )
}

/** Varios botones de envío: cada uno manda su valor en el campo "accion". */
function Botones({ botones }: { botones: { texto: string; valor: string; clase?: string }[] }) {
  const { pending } = useFormStatus()
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {botones.map((b) => <button key={b.valor} className={`btn ${b.clase ?? 'oscuro'}`} type="submit" name="accion" value={b.valor} disabled={pending}>{pending ? 'Guardando…' : b.texto}</button>)}
    </div>
  )
}

/** Formulario con acción de servidor: muestra el resultado y bloquea el botón mientras guarda. */
export default function Formulario({
  accion, children, boton, claseBoton, className = 'form', confirmar, terminado, botones,
}: {
  accion: (prev: Estado, fd: FormData) => Promise<Estado>
  children: React.ReactNode
  boton: string
  claseBoton?: string
  className?: string
  confirmar?: string
  /** Si se pasa, al salir bien el formulario desaparece y se muestra esto debajo del mensaje. */
  terminado?: React.ReactNode
  /** En lugar de un solo botón, varios (por ejemplo Guardar borrador y Publicar). */
  botones?: { texto: string; valor: string; clase?: string }[]
}) {
  const [estado, ejecutar] = useActionState(accion, null)
  if (terminado && estado?.ok) {
    return (
      <div className="form" role="status" tabIndex={-1} ref={(el) => el?.focus()}>
        <p className="aviso ok" style={{ margin: 0 }}>{estado.ok}</p>
        {terminado}
      </div>
    )
  }
  return (
    <form
      action={ejecutar}
      className={className}
      onSubmit={confirmar ? (e) => { if (!window.confirm(confirmar)) e.preventDefault() } : undefined}
    >
      {children}
      {estado?.error && <p className="aviso error" role="alert">{estado.error}</p>}
      {estado?.ok && <p className="aviso ok" role="status">{estado.ok}</p>}
      {botones ? <Botones botones={botones} /> : <div><Enviar texto={boton} clase={claseBoton} /></div>}
    </form>
  )
}
