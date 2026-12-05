import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Formulario from '@/components/Formulario'
import { usuarioActual } from '@/lib/supabase'
import { ars, ESTADOS, fecha, noches } from '@/lib/formato'
import { cancelarReserva, guardarPerfil } from './acciones'
import { salir } from '../(cuenta)/acciones'

export const metadata: Metadata = { title: 'Mis reservas', robots: { index: false } }

type Fila = { code: string; check_in: string; check_out: string; status: string; total_ars: number | null; adults: number; children: number; establishments: { name: string; slug: string } | null }

export default async function MiCuenta() {
  const { sb, user } = await usuarioActual()
  if (!user) redirect('/login?volver=/mi-cuenta')
  const [{ data: perfil }, { data }] = await Promise.all([
    sb.from('profiles').select('full_name, phone, account_type, marketing_consent').eq('id', user.id).maybeSingle(),
    sb.from('reservations').select('code, check_in, check_out, status, total_ars, adults, children, establishments(name, slug)').eq('traveler_id', user.id).order('check_in', { ascending: false }).limit(50),
  ])
  const reservas = (data ?? []) as unknown as Fila[]

  return (
    <>
      <Encabezado />
      <main className="banda" style={{ paddingTop: 24 }}>
        <div className="ancho" style={{ display: 'grid', gap: 28 }}>
          <div className="cabeza" style={{ marginBottom: 0 }}>
            <div><h1 className="titulo">Hola{perfil?.full_name ? `, ${perfil.full_name.split(' ')[0]}` : ''}</h1><p>Acá ves tus solicitudes de reserva y su estado.</p></div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {perfil?.account_type === 'alojamiento' && <Link className="btn oscuro" href="/business">Ir a mi panel</Link>}
              <form action={salir}><button className="btn linea" type="submit">Salir</button></form>
            </div>
          </div>

          {reservas.length === 0 ? (
            <div className="vacio"><h2 className="subtitulo">Todavía no pediste reservas</h2><p>Buscá un alojamiento y pedí tu reserva directo, sin comisiones.</p><Link className="btn oscuro" href="/alojamientos">Buscar alojamiento</Link></div>
          ) : (
            <div className="tabla"><table>
              <thead><tr><th>Alojamiento</th><th>Fechas</th><th>Personas</th><th className="num">Total estimado</th><th>Estado</th><th></th></tr></thead>
              <tbody>{reservas.map((r) => (
                <tr key={r.code}>
                  <td>{r.establishments ? <Link href={`/alojamiento/${r.establishments.slug}`}>{r.establishments.name}</Link> : 'Alojamiento'}<br /><span className="chica">Código {r.code}</span></td>
                  <td>{fecha(r.check_in)} al {fecha(r.check_out)}<br /><span className="chica">{noches(r.check_in, r.check_out)} noches</span></td>
                  <td>{r.adults + r.children}</td>
                  <td className="num">{ars(r.total_ars)}</td>
                  <td><span className={`estado-res ${r.status}`}>{ESTADOS[r.status] ?? r.status}</span></td>
                  <td>{['pendiente', 'sena_pendiente'].includes(r.status) && (
                    <Formulario accion={cancelarReserva} boton="Cancelar" claseBoton="peligro chico" className="" confirmar="¿Cancelar esta solicitud de reserva?">
                      <input type="hidden" name="codigo" value={r.code} />
                    </Formulario>
                  )}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}

          <details className="caja">
            <summary>Mis datos</summary>
            <div>
              <Formulario accion={guardarPerfil} boton="Guardar">
                <div className="fila">
                  <label>Nombre y apellido<input name="nombre" required defaultValue={perfil?.full_name ?? ''} maxLength={120} /></label>
                  <label>Teléfono<input name="telefono" type="tel" defaultValue={perfil?.phone ?? ''} maxLength={25} /></label>
                </div>
                <label className="check"><input type="checkbox" name="novedades" value="si" defaultChecked={perfil?.marketing_consent} /> Quiero recibir novedades y promociones.</label>
              </Formulario>
              <p className="chica">Email: {user.email}. <Link href="/actualizar-clave">Cambiar contraseña</Link></p>
            </div>
          </details>
        </div>
      </main>
      <Pie />
    </>
  )
}
