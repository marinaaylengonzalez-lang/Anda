import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Formulario from '@/components/Formulario'
import { usuarioActual } from '@/lib/supabase'
import { MOTIVOS_DENUNCIA } from '@/lib/denuncias'
import { crearDenuncia } from './acciones'

export const metadata: Metadata = { title: 'Denunciar un alojamiento', robots: { index: false } }

export default async function Denunciar({ searchParams }: { searchParams: Promise<{ a?: string; c?: string }> }) {
  const { a, c } = await searchParams
  if (!a || !/^[a-z0-9-]{3,90}$/.test(a)) notFound()
  const { sb, user } = await usuarioActual()
  const { data: est } = await sb.from('establishments').select('name, slug').eq('slug', a).maybeSingle()
  if (!est) notFound()
  const codigo = c && /^[A-Fa-f0-9]{8}$/.test(c) ? c.toUpperCase() : ''
  return (
    <>
        <h1 className="titulo" style={{ fontSize: 32 }}>Denunciar a {est.name}</h1>
        <p style={{ margin: 0 }}>Usá este formulario si tuviste un problema serio: te cobraron y no te dieron el lugar, no te respetaron una reserva o los datos son falsos. Para dudas o pedidos, escribile directo al alojamiento.</p>
        <Formulario accion={crearDenuncia} boton="Enviar denuncia" terminado={<Link className="btn linea" href={`/alojamiento/${est.slug}`}>Volver al alojamiento</Link>}>
          <input type="hidden" name="a" value={est.slug} />
          <label>¿Qué pasó?<select name="motivo" required defaultValue=""><option value="" disabled>Elegí</option>{Object.entries(MOTIVOS_DENUNCIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Contanos los detalles<textarea name="detalle" required minLength={20} maxLength={2000} placeholder="Fechas, montos, qué te dijeron y qué hiciste para resolverlo." /></label>
          <div className="fila">
            <label>Código de reserva{user ? ' (si tenés)' : ''}<input name="codigo" maxLength={8} pattern="[A-Fa-f0-9]{8}" required={!user} defaultValue={codigo} style={{ textTransform: 'uppercase' }} /></label>
            {!user && <label>Email de la reserva<input name="email" type="email" required maxLength={160} autoComplete="email" /></label>}
          </div>
          {!user && <p className="chica" style={{ margin: 0 }}>Sin cuenta necesitás el código y el email de una reserva en este alojamiento. ¿Tenés cuenta? <Link href={`/login?volver=${encodeURIComponent(`/denunciar?a=${est.slug}`)}`}>Ingresá</Link>.</p>}
        </Formulario>
        <p className="chica" style={{ margin: 0 }}>Revisamos cada denuncia y le pedimos su versión al alojamiento. Las denuncias graves comprobadas, o las que el alojamiento no resuelve, pueden llevar a suspender su publicación. Las denuncias falsas también tienen consecuencias. <Link href="/condiciones">Condiciones</Link>.</p>
    </>
  )
}
