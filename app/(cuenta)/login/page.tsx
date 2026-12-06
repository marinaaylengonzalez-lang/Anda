import type { Metadata } from 'next'
import Link from 'next/link'
import Formulario from '@/components/Formulario'
import { ingresar } from '../acciones'

export const metadata: Metadata = { title: 'Ingresar', robots: { index: false } }

export default async function Login({ searchParams }: { searchParams: Promise<{ volver?: string; error?: string }> }) {
  const { volver = '', error } = await searchParams
  return (
    <>
      <h1 className="titulo" style={{ fontSize: 36 }}>Ingresá a RentalMundo</h1>
      <p style={{ margin: 0 }}>Con la misma cuenta entrás como viajero o al panel de tu alojamiento.</p>
      {error && <p className="aviso error">El enlace venció o ya se usó. Pedí uno nuevo.</p>}
      <Formulario accion={ingresar} boton="Ingresar">
        <input type="hidden" name="volver" value={volver} />
        <label>Email<input name="email" type="email" required autoComplete="email" maxLength={160} /></label>
        <label>Contraseña<input name="password" type="password" required autoComplete="current-password" minLength={8} /></label>
      </Formulario>
      <p className="chica" style={{ margin: 0 }}><Link href="/recuperar">Me olvidé la contraseña</Link></p>
      <hr style={{ border: 0, borderTop: '1px solid var(--linea)', width: '100%' }} />
      <p style={{ margin: 0 }}>¿No tenés cuenta? <Link href="/registro">Crear cuenta de viajero</Link> o <Link href="/registro-establecimiento">registrar mi alojamiento</Link>.</p>
    </>
  )
}
