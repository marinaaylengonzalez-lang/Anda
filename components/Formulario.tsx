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

/** Formulario con acción de servidor: muestra el resultado y bloquea el botón mientras guarda. */
export default function Formulario({
  accion, children, boton, claseBoton, className = 'form', confirmar,
}: {
  accion: (prev: Estado, fd: FormData) => Promise<Estado>
  children: React.ReactNode
  boton: string
  claseBoton?: string
  className?: string
  confirmar?: string
}) {
  const [estado, ejecutar] = useActionState(accion, null)
  return (
    <form
      action={ejecutar}
      className={className}
      onSubmit={confirmar ? (e) => { if (!window.confirm(confirmar)) e.preventDefault() } : undefined}
    >
      {children}
      {estado?.error && <p className="aviso error" role="alert">{estado.error}</p>}
      {estado?.ok && <p className="aviso ok" role="status">{estado.ok}</p>}
      <div><Enviar texto={boton} clase={claseBoton} /></div>
    </form>
  )
}
