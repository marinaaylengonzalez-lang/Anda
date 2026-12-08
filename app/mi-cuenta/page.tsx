import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Formulario from '@/components/Formulario'
import { usuarioActual } from '@/lib/supabase'
import { dinero, ESTADOS, fecha, hoyAR, noches } from '@/lib/formato'
import { cancelarReserva, cerrarDenuncia, dejarOpinion, guardarPerfil } from './acciones'
import { salir } from '../(cuenta)/acciones'

export const metadata: Metadata = { title: 'Mis reservas', robots: { index: false } }

type Fila = { id: string; code: string; check_in: string; check_out: string; status: string; total_ars: number | null; adults: number; children: number; establishments: { name: string; slug: string; moneda: string } | null }

export default async function MiCuenta() {
  const { sb, user } = await usuarioActual()
  if (!user) redirect('/login?volver=/mi-cuenta')
  // Suma a la cuenta las reservas que hizo sin cuenta con el mismo email (solo si el email está confirmado)
  await sb.rpc('vincular_mis_reservas')
  const [{ data: perfil }, { data }] = await Promise.all([
    sb.from('profiles').select('full_name, phone, account_type, marketing_consent, is_admin').eq('id', user.id).maybeSingle(),
    sb.from('reservations').select('id, code, check_in, check_out, status, total_ars, adults, children, establishments(name, slug, moneda)').eq('traveler_id', user.id).order('check_in', { ascending: false }).limit(50),
  ])
  const reservas = (data ?? []) as unknown as Fila[]
  const hoy = hoyAR()
  const { data: favoritos } = await sb.from('favorites').select('establishments(slug, name, city, status)').eq('user_id', user.id).order('created_at', { ascending: false })
  const { data: denuncias } = await sb.from('denuncias').select('id, motivo, estado, created_at, establishments(name)').eq('reporter_id', user.id).order('created_at', { ascending: false }).limit(10)
  const misDenuncias = (denuncias ?? []) as unknown as { id: string; motivo: string; estado: string; created_at: string; establishments: { name: string } | null }[]
  const misFavoritos = ((favoritos ?? []) as unknown as { establishments: { slug: string; name: string; city: string | null; status: string } | null }[])
    .map((x) => x.establishments).filter((e): e is NonNullable<typeof e> => !!e && e.status === 'publicado')
  const { data: hechas } = reservas.length ? await sb.from('reviews').select('reservation_id').eq('traveler_id', user.id) : { data: [] }
  const opinadas = new Set((hechas ?? []).map((o) => o.reservation_id))
  const paraOpinar = reservas.filter((r) => !opinadas.has(r.id) && (r.status === 'finalizada' || (['confirmada', 'parcialmente_pagada', 'pagada', 'check_in'].includes(r.status) && r.check_out <= hoy)))

  return (
    <>
      <Encabezado />
      <main id="contenido" tabIndex={-1} className="banda" style={{ paddingTop: 24 }}>
        <div className="ancho" style={{ display: 'grid', gap: 28 }}>
          <div className="cabeza" style={{ marginBottom: 0 }}>
            <div><h1 className="titulo">Hola{perfil?.full_name ? `, ${perfil.full_name.split(' ')[0]}` : ''}</h1><p>Acá ves tus solicitudes de reserva y su estado.</p>{perfil?.is_admin && <p><Link className="btn chico oscuro" href="/admin">Administración RentalMundo</Link></p>}</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {perfil?.account_type === 'alojamiento' && <Link className="btn oscuro" href="/business">Ir a mi panel</Link>}
              <form action={salir}><button className="btn linea" type="submit">Salir</button></form>
            </div>
          </div>

          {misDenuncias.length > 0 && (
            <section className="tarjeta" aria-labelledby="t-den" style={{ display: 'grid', gap: 10 }}>
              <h2 id="t-den" className="subtitulo">Mis denuncias</h2>
              {misDenuncias.map((d) => (
                <div key={d.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>{d.establishments?.name} · {fecha(d.created_at.slice(0, 10))} · <strong>{{ abierta: 'En revisión', resuelta: 'Resuelta', confirmada: 'Confirmada', descartada: 'Descartada' }[d.estado]}</strong></span>
                  {d.estado === 'abierta' && <Formulario accion={cerrarDenuncia} boton="Ya se resolvió" claseBoton="linea chico" className="rapido" confirmar="¿Marcar la denuncia como resuelta? Se cierra y no cuenta en contra del alojamiento."><input type="hidden" name="id" value={d.id} /></Formulario>}
                </div>
              ))}
            </section>
          )}
          <section className="tarjeta" aria-labelledby="t-fav" style={{ display: 'grid', gap: 12 }}>
            <h2 id="t-fav" className="subtitulo">Mis favoritos</h2>
            {misFavoritos.length === 0
              ? <p style={{ margin: 0 }}>Tocá <strong>♡ Guardar en favoritos</strong> en cualquier alojamiento para tenerlo a mano acá.</p>
              : <ul className="lista-fav">{misFavoritos.map((e) => <li key={e.slug}><Link href={`/alojamiento/${e.slug}`}><strong>{e.name}</strong>{e.city && <span className="chica"> · {e.city}</span>}</Link></li>)}</ul>}
          </section>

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
                  <td className="num">{dinero(r.total_ars, r.establishments?.moneda)}</td>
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

          {paraOpinar.length > 0 && (
            <section className="tarjeta" aria-labelledby="t-op" style={{ display: 'grid', gap: 16 }}>
              <h2 id="t-op" className="subtitulo">Contá cómo te fue</h2>
              {paraOpinar.map((r) => (
                <Formulario key={r.code} accion={dejarOpinion} boton="Publicar opinión">
                  <input type="hidden" name="codigo" value={r.code} />
                  <p style={{ margin: 0 }}><b>{r.establishments?.name}</b> · {fecha(r.check_in)} al {fecha(r.check_out)}</p>
                  <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                    <legend className="chica" style={{ marginBottom: 6 }}>Puntaje</legend>
                    {[5, 4, 3, 2, 1].map((n) => <label key={n} className="check"><input type="radio" name="puntaje" value={n} required /> {n} {n === 1 ? 'estrella' : 'estrellas'}</label>)}
                  </fieldset>
                  <label>Comentario (opcional)<textarea name="comentario" maxLength={1500} style={{ minHeight: 70 }} /></label>
                </Formulario>
              ))}
              <p className="chica" style={{ margin: 0 }}>Tu opinión se publica con tu primer nombre. El alojamiento puede responderla.</p>
            </section>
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
