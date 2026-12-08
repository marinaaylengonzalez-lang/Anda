import Link from 'next/link'
import Formulario from '@/components/Formulario'
import InvitarEquipo from '@/components/InvitarEquipo'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { fecha } from '@/lib/formato'
import { esAdministrador, PERMISOS, ROLES, type Rol } from '@/lib/roles'
import { cambiarRol, cancelarInvitacion, invitarEquipo, quitarMiembro } from '../acciones'

type Miembro = { user_id: string; email: string; role: Rol; created_at: string; yo: boolean }
const ASIGNABLES = (['admin', 'recepcion', 'limpieza'] as const).map((r) => ({ valor: r, ...ROLES[r] }))

const ORDEN: Rol[] = ['admin', 'recepcion', 'limpieza']
const tablaPermisos = (
  <section className="tarjeta" style={{ display: 'grid', gap: 10 }} aria-labelledby="t-permisos">
    <h2 id="t-permisos" className="subtitulo" style={{ fontSize: 20, margin: 0 }}>Qué puede hacer cada rol</h2>
    <div className="tabla"><table>
      <thead><tr><th scope="col">Tarea</th>{ORDEN.map((r) => <th key={r} scope="col" className="num">{ROLES[r].nombre}</th>)}</tr></thead>
      <tbody>{PERMISOS.map((p) => (
        <tr key={p.tarea}><th scope="row" style={{ fontWeight: 400 }}>{p.tarea}</th>
          {ORDEN.map((r) => <td key={r} className="num">{p.roles.includes(r) ? <span aria-label="Sí">✓</span> : <span aria-label="No" style={{ opacity: .4 }}>—</span>}</td>)}</tr>
      ))}</tbody>
    </table></div>
    <ul className="chica" style={{ margin: 0, paddingLeft: '1.2em', display: 'grid', gap: 2 }}>{ORDEN.map((r) => <li key={r}><b>{ROLES[r].nombre}:</b> {ROLES[r].detalle}</li>)}</ul>
  </section>
)

export default async function Equipo() {
  const { sb, est, plan, rol, tiene } = await contextoNegocio()
  if (!est) return null
  const dueno = esAdministrador(rol)
  const max = plan?.max_users ?? null
  // El equipo es para alojamientos más grandes: desde Gestioná
  if (!tiene('equipo')) {
    const con = planQueIncluye(await getPlanes(sb), 'equipo')
    return (<><header><h1>Equipo</h1></header>
      <div className="bloqueado"><h2 className="subtitulo">Sumá a tu equipo al panel</h2>
        <p style={{ margin: 0, maxWidth: '60ch' }}>Con el plan {con?.name ?? 'Gestioná'} invitás a otros administradores, a recepción y a limpieza. Cada uno entra con su usuario: un administrador ve todo, recepción solo las reservas y limpieza solo las unidades para limpiar.</p>
        <Link className="btn" href="/business/plan">Ver planes</Link></div>
      {tablaPermisos}</>)
  }
  const [{ data: miembros }, { data: invitaciones }] = await Promise.all([
    sb.rpc('equipo', { p_org: est.org_id }),
    dueno ? sb.from('invitaciones').select('id, email, role, expires_at').eq('org_id', est.org_id).is('accepted_at', null).gt('expires_at', new Date().toISOString()) : Promise.resolve({ data: [] }),
  ])
  const lista = (miembros ?? []) as Miembro[]
  const pendientes = (invitaciones ?? []) as { id: string; email: string; role: Rol; expires_at: string }[]

  return (
    <>
      <header><div><h1>Equipo</h1><p style={{ margin: '.4em 0 0' }}>Cada persona entra con su usuario y ve solo lo que necesita. {max ? `Tu plan permite ${max} personas.` : 'Tu plan no tiene límite de personas.'}</p></div></header>
      <section className="tarjeta" style={{ display: 'grid', gap: 10 }}>
        <h2 className="subtitulo" style={{ fontSize: 20, margin: 0 }}>Quiénes usan el panel</h2>
        <ul className="lista-hoy">{lista.map((m) => (
          <li key={m.user_id} className="fila-hoy">
            <span><strong>{m.email}</strong>{m.yo ? ' (vos)' : ''}<span className="chica" style={{ display: 'block' }}>{ROLES[m.role].nombre}{m.role === 'owner' ? ' · creó el alojamiento' : ''} · desde {fecha(m.created_at.slice(0, 10))}</span></span>
            {dueno && m.role !== 'owner' && !m.yo && (
              <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'end' }}>
                <Formulario accion={cambiarRol} boton="Cambiar" claseBoton="chico linea" className="rapido">
                  <input type="hidden" name="usuario" value={m.user_id} />
                  <select name="rol" defaultValue={m.role} aria-label={`Rol de ${m.email}`}>{ASIGNABLES.map((r) => <option key={r.valor} value={r.valor}>{r.nombre}</option>)}</select>
                </Formulario>
                <Formulario accion={quitarMiembro} boton="Quitar" claseBoton="chico linea" className="rapido" confirmar={`¿Quitar a ${m.email}? Deja de tener acceso al panel.`}>
                  <input type="hidden" name="usuario" value={m.user_id} />
                </Formulario>
              </span>
            )}
          </li>
        ))}</ul>
      </section>

      {dueno ? (
        <section className="tarjeta" style={{ display: 'grid', gap: 12 }}>
          <h2 className="subtitulo" style={{ fontSize: 20, margin: 0 }}>Invitar a alguien</h2>
          <InvitarEquipo invitar={invitarEquipo} roles={ASIGNABLES} />
          {pendientes.length > 0 && <>
            <h3 style={{ margin: '8px 0 0', fontSize: 16 }}>Invitaciones sin aceptar</h3>
            <ul className="lista-hoy">{pendientes.map((i) => (
              <li key={i.id} className="fila-hoy">
                <span>{i.email}<span className="chica" style={{ display: 'block' }}>{ROLES[i.role].nombre} · vence el {fecha(i.expires_at.slice(0, 10))}</span></span>
                <Formulario accion={cancelarInvitacion} boton="Cancelar" claseBoton="chico linea" className="rapido"><input type="hidden" name="id" value={i.id} /></Formulario>
              </li>
            ))}</ul>
          </>}
        </section>
      ) : <p className="aviso info">Solo un administrador puede invitar o quitar personas.</p>}

      {tablaPermisos}
    </>
  )
}
