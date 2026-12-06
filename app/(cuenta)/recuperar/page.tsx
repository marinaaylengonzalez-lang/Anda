import type { Metadata } from 'next'
import Link from 'next/link'
import Formulario from '@/components/Formulario'
import { recuperarClave } from '../acciones'

export const metadata: Metadata = { title: 'Recuperar contraseña', robots: { index: false } }

export default function Recuperar() {
  return (
    <>
      <h1 className="titulo" style={{ fontSize: 36 }}>Recuperá tu contraseña</h1>
      <p style={{ margin: 0 }}>Escribí el email de tu cuenta y te mandamos un enlace para crear una nueva.</p>
      <Formulario accion={recuperarClave} boton="Enviarme el enlace" terminado={<p style={{ margin: 0 }}><Link href="/login">Volver a ingresar</Link></p>}>
        <label>Email<input name="email" type="email" required autoComplete="email" maxLength={160} /></label>
      </Formulario>
    </>
  )
}
