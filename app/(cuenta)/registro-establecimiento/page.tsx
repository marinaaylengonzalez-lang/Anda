import type { Metadata } from 'next'
import Link from 'next/link'
import TraducirPt from '@/components/TraducirPt'
import { idioma } from '@/lib/idioma'
import Formulario from '@/components/Formulario'
import { registrarAlojamiento } from '../acciones'
import { supabaseServidor } from '@/lib/supabase'
import { getProvincias, getTipos } from '@/lib/datos'
import PaisProvincia from '@/components/PaisProvincia'

export const metadata: Metadata = { title: 'Registrá tu alojamiento gratis' }

export default async function RegistroEstablecimiento() {
  const sb = await supabaseServidor()
  const [provincias, tipos] = await Promise.all([getProvincias(sb), getTipos(sb)])
  return (
    <>{(await idioma()) === "pt" && <TraducirPt />}
      <h1 className="titulo" style={{ fontSize: 36 }}>Que aparezca tu alojamiento en RentalMundo</h1>
      <p style={{ margin: 0 }}>Empezás gratis con el plan Aparecé. Sin comisión por reserva, nunca. Después completás fotos, descripción y habitaciones desde tu panel.</p>
      <Formulario accion={registrarAlojamiento} boton="Registrar mi alojamiento" terminado={<>
        <p style={{ margin: 0 }}>Abrí el email de RentalMundo (si no llega en unos minutos, mirá en Spam o Promociones) y tocá el enlace para confirmar. Después entrás a tu panel, completás la ficha y la publicás.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><Link className="btn oscuro" href="/login?volver=/business">Ya confirmé, ingresar</Link><Link className="btn linea" href="/">Volver al inicio</Link></div>
      </>}>
        <label>Nombre del alojamiento<input name="alojamiento" required minLength={2} maxLength={120} /></label>
        <div className="fila">
          <label>Tipo<select name="tipo" required defaultValue=""><option value="" disabled>Elegí</option>{tipos.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</select></label>
        </div>
        <PaisProvincia provincias={provincias} required />
        <label>Ciudad o localidad<input name="ciudad" required minLength={2} maxLength={80} /></label>
        <div className="fila">
          <label>WhatsApp del alojamiento<input name="whatsapp" type="tel" inputMode="tel" maxLength={25} placeholder="5493757123456" /><span className="ayuda">Con código de país y área. Se muestra desde el plan Conectá.</span></label>
          <label>Teléfono de contacto<input name="telefono" type="tel" maxLength={25} autoComplete="tel" /></label>
        </div>
        <label>Tu nombre y apellido<input name="nombre" required minLength={2} maxLength={120} autoComplete="name" /></label>
        <label>Email<input name="email" type="email" required autoComplete="email" maxLength={160} /></label>
        <label>Contraseña<input name="password" type="password" required minLength={8} autoComplete="new-password" /><span className="ayuda">Al menos 8 caracteres.</span></label>
        <label className="check"><input type="checkbox" name="terminos" value="si" required /> Acepto los términos y la política de privacidad de RentalMundo.</label>
      </Formulario>
      <p style={{ margin: 0 }}>¿Ya tenés cuenta? <Link href="/login?volver=/business">Ingresá</Link>.</p>
    </>
  )
}
