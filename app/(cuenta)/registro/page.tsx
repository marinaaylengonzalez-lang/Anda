import type { Metadata } from 'next'
import Link from 'next/link'
import Formulario from '@/components/Formulario'
import { registrarViajero } from '../acciones'

export const metadata: Metadata = { title: 'Crear cuenta de viajero' }

export default function Registro() {
  return (
    <>
      <h1 className="titulo" style={{ fontSize: 36 }}>Creá tu cuenta de viajero</h1>
      <p style={{ margin: 0 }}>Es gratis. Con tu cuenta accedés a <b>descuentos exclusivos RentalMundo</b> en los alojamientos que los ofrecen, seguís todas tus reservas en un lugar y dejás opiniones verificadas. Si ya reservaste sin cuenta con este email, la reserva aparece sola.</p>
      <Formulario accion={registrarViajero} boton="Crear mi cuenta" terminado={<>
        <p style={{ margin: 0 }}>Abrí el email de RentalMundo (si no llega en unos minutos, mirá en Spam o Promociones) y tocá el enlace para confirmar tu cuenta.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><Link className="btn oscuro" href="/login">Ya confirmé, ingresar</Link><Link className="btn linea" href="/alojamientos">Buscar alojamiento</Link></div>
      </>}>
        <label>Nombre y apellido<input name="nombre" required minLength={2} maxLength={120} autoComplete="name" /></label>
        <label>Email<input name="email" type="email" required autoComplete="email" maxLength={160} /></label>
        <label>Contraseña<input name="password" type="password" required minLength={8} autoComplete="new-password" /><span className="ayuda">Al menos 8 caracteres.</span></label>
        <label className="check"><input type="checkbox" name="terminos" value="si" required /> Acepto los términos y la política de privacidad de RentalMundo.</label>
        <label className="check"><input type="checkbox" name="novedades" value="si" /> Quiero recibir novedades y promociones (opcional).</label>
      </Formulario>
      <p style={{ margin: 0 }}>¿Tenés un alojamiento? <Link href="/registro-establecimiento">Registralo acá</Link>.</p>
    </>
  )
}
