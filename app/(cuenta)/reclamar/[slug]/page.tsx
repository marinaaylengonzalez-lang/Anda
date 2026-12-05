import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import Formulario from '@/components/Formulario'
import { usuarioActual } from '@/lib/supabase'
import { reclamar } from './acciones'

export const metadata: Metadata = { title: 'Reclamar alojamiento', robots: { index: false } }

export default async function Reclamar({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) notFound()
  const { sb, user } = await usuarioActual()
  if (!user) redirect(`/login?volver=${encodeURIComponent(`/reclamar/${slug}`)}`)
  const { data: f } = await sb.rpc('ficha_publica', { p_slug: slug })
  if (!f) notFound()
  const ficha = f as { id: string; name: string; city: string | null; province: string | null; informativo: boolean }
  const { data: pedido } = await sb.from('property_claims').select('status').eq('establishment_id', ficha.id).order('created_at', { ascending: false }).limit(1).maybeSingle()

  return (
    <>
      <h1 className="titulo" style={{ fontSize: 34 }}>Reclamá {ficha.name}</h1>
      <p style={{ margin: 0 }}>{[ficha.city, ficha.province].filter(Boolean).join(', ')}</p>
      {!ficha.informativo ? (
        <p className="aviso info">Este alojamiento ya lo administra su dueño. Si creés que es un error, escribinos.</p>
      ) : pedido?.status === 'pendiente' ? (
        <p className="aviso info">Ya recibimos tu pedido. Te vamos a contactar para verificarlo.</p>
      ) : (
        <>
          <p style={{ margin: 0 }}>Cuando verifiquemos que representás al alojamiento, la ficha pasa a tu cuenta con el plan Aparecé gratis. Después sumás fotos, habitaciones, precios y WhatsApp cuando quieras.</p>
          <Formulario accion={reclamar} boton="Enviar pedido">
            <input type="hidden" name="id" value={ficha.id} />
            <label>¿Qué sos del alojamiento?<select name="rol" required defaultValue="">
              <option value="" disabled>Elegí</option>
              <option value="propietario">Propietario</option><option value="administrador">Administrador</option>
              <option value="gerente">Gerente</option><option value="otro">Otro</option>
            </select></label>
            <label>Teléfono de contacto<input name="telefono" type="tel" required maxLength={25} pattern="[0-9+ ()\-]{6,25}" autoComplete="tel" /></label>
            <label>Algo que nos ayude a verificarte (opcional)<textarea name="mensaje" maxLength={1000} placeholder="Email del alojamiento, web, redes, CUIT…" /></label>
            <label className="check"><input type="checkbox" name="declaro" value="si" required /> Declaro que represento a este alojamiento y estoy autorizado a administrar su perfil.</label>
          </Formulario>
        </>
      )}
      <p className="chica" style={{ margin: 0 }}><Link href={`/alojamiento/${slug}`}>Volver a la ficha</Link></p>
    </>
  )
}
