import type { Metadata } from 'next'
import Link from 'next/link'
import TraducirPt from '@/components/TraducirPt'
import { idioma } from '@/lib/idioma'
import Formulario from '@/components/Formulario'
import { usuarioActual } from '@/lib/supabase'
import { ROLES, type Rol } from '@/lib/roles'
import { aceptarInvitacion } from './acciones'

export const metadata: Metadata = { title: 'Sumate al equipo', robots: { index: false } }

export default async function Unirme({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = '' } = await searchParams
  const valido = /^[0-9a-f]{64}$/.test(t)
  const { sb, user } = await usuarioActual()
  const volver = encodeURIComponent(`/unirme?t=${t}`)
  if (!valido) return <>{(await idioma()) === "pt" && <TraducirPt />}<h1 className="titulo" style={{ fontSize: 32 }}>Enlace inválido</h1><p>Pedile a quien te invitó que te mande uno nuevo.</p></>
  if (!user) return (
    <>{(await idioma()) === "pt" && <TraducirPt />}
      <h1 className="titulo" style={{ fontSize: 32 }}>Te invitaron a un equipo</h1>
      <p style={{ margin: 0 }}>Para aceptar, entrá o creá tu cuenta con el mismo email al que te llegó la invitación. Si recién la creás, después volvé a abrir este enlace.</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link className="btn" href={`/login?volver=${volver}`}>Ingresar</Link>
        <Link className="btn linea" href="/registro">Crear mi cuenta</Link>
      </div>
    </>
  )
  const { data } = await sb.rpc('ver_invitacion', { p_token: t })
  const inv = data as { alojamiento: string; rol: Rol; email: string; vencida: boolean } | null
  if (!inv || inv.vencida) return <>{(await idioma()) === "pt" && <TraducirPt />}<h1 className="titulo" style={{ fontSize: 32 }}>La invitación venció</h1><p>Pedile a quien te invitó que te mande una nueva desde su panel, en Equipo.</p></>
  return (
    <>{(await idioma()) === "pt" && <TraducirPt />}
      <h1 className="titulo" style={{ fontSize: 32 }}>Sumate a {inv.alojamiento}</h1>
      <p style={{ margin: 0 }}>Vas a entrar como <strong>{ROLES[inv.rol].nombre}</strong>: {ROLES[inv.rol].detalle.toLowerCase()}</p>
      {user.email?.toLowerCase() !== inv.email
        ? <p className="aviso error" role="alert">La invitación es para {inv.email} y entraste como {user.email}. Salí e ingresá con ese email.</p>
        : <Formulario accion={aceptarInvitacion} boton="Aceptar y entrar al panel"><input type="hidden" name="t" value={t} /></Formulario>}
    </>
  )
}
