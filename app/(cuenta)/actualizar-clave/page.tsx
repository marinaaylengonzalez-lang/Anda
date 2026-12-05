import type { Metadata } from 'next'
import Link from 'next/link'
import Formulario from '@/components/Formulario'
import { actualizarClave } from '../acciones'

export const metadata: Metadata = { title: 'Nueva contraseña', robots: { index: false } }

export default function ActualizarClave() {
  return (
    <>
      <h1 className="titulo" style={{ fontSize: 36 }}>Creá tu contraseña nueva</h1>
      <Formulario accion={actualizarClave} boton="Guardar contraseña">
        <label>Contraseña nueva<input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
        <label>Repetila<input name="repetir" type="password" required minLength={8} autoComplete="new-password" /></label>
      </Formulario>
      <p style={{ margin: 0 }}><Link href="/business">Ir a mi panel</Link> · <Link href="/mi-cuenta">Ir a mis reservas</Link></p>
    </>
  )
}
