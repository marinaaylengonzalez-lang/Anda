import type { Metadata } from 'next'
import Link from 'next/link'
import Logo from '@/components/Logo'
import NavPanel from '@/components/NavPanel'
import BarraMovil from '@/components/BarraMovil'
import AsistentePanel from '@/components/AsistentePanel'
import Formulario from '@/components/Formulario'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { contextoNegocio } from '@/lib/negocio'
import { inicioDe, permitido, ROLES } from '@/lib/roles'
import { getPlanes, getProvincias, getTipos, planQueIncluye } from '@/lib/datos'
import { idioma } from '@/lib/idioma'
import TraducirPt from '@/components/TraducirPt'
import PaisProvincia from '@/components/PaisProvincia'
import { elegirAlojamiento, crearMiAlojamiento } from './acciones'
import { salir } from '../(cuenta)/acciones'

// Instalado en el celular, el panel abre como app propia directo en "Hoy"
export const metadata: Metadata = {
  title: 'Panel del alojamiento', robots: { index: false }, manifest: '/panel.webmanifest',
  appleWebApp: { capable: true, title: 'RM Gestión', statusBarStyle: 'black-translucent' },
}

export default async function LayoutNegocio({ children }: { children: React.ReactNode }) {
  const [{ sb, establecimientos, est, plan, tiene, rol, pausado }, l] = await Promise.all([contextoNegocio(), idioma()])
  // Panel en portugués: se traduce en el navegador con el diccionario de lib/panel-pt
  const pt = l === 'pt'
  const traducir = pt ? <TraducirPt /> : null

  // Equipo en pausa: el plan del alojamiento ya no incluye equipo
  if (pausado) return (
    <main id="contenido" tabIndex={-1} className={`banda${pt ? ' pt-panel' : ''}`}>{traducir}
      <div className="tarjeta" style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 14 }}>
        <Logo negativo />
        <h1 className="titulo" style={{ fontSize: 30 }}>Tu acceso está en pausa</h1>
        <p style={{ margin: 0 }}>El plan de {est?.name ?? 'este alojamiento'} ya no incluye equipo, así que por ahora solo entra el dueño. Cuando vuelva a un plan con equipo, entrás de nuevo con tu usuario, sin hacer nada.</p>
        <p style={{ margin: 0 }}>Avisale al dueño del alojamiento.</p>
        <form action={salir}><button className="btn linea" type="submit">Salir</button></form>
      </div>
    </main>
  )

  if (!est) {
    // Alta hablando con el asistente: se muestra la conversación en lugar del formulario
    if (((await headers()).get('x-ruta') ?? '').startsWith('/business/crear-con-ia')) return (
      <main id="contenido" tabIndex={-1} className={`banda${pt ? ' pt-panel' : ''}`}>{traducir}
        <div style={{ maxWidth: 820, margin: '0 auto', display: 'grid', gap: 16 }}><Logo negativo />{children}</div>
      </main>
    )
    const [provincias, tipos] = await Promise.all([getProvincias(sb), getTipos(sb)])
    return (
      <main id="contenido" tabIndex={-1} className={`banda${pt ? ' pt-panel' : ''}`}>{traducir}
        <div className="tarjeta" style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 16 }}>
          <Logo negativo />
          <h1 className="titulo" style={{ fontSize: 34 }}>Sumá tu alojamiento</h1>
          <p style={{ margin: 0 }}>Tu cuenta todavía no tiene un alojamiento. Cargalo gratis y después completás la ficha desde el panel.</p>
          <Link className="btn ambar" href="/business/crear-con-ia">Creá tu alojamiento hablando con el asistente</Link>
          <p className="chica" style={{ margin: 0 }}>O completá estos datos y seguís desde el panel:</p>
          <Formulario accion={crearMiAlojamiento} boton="Crear mi alojamiento">
            <label>Nombre del alojamiento<input name="nombre" required minLength={2} maxLength={120} /></label>
            <div className="fila">
              <label>Tipo<select name="tipo" required defaultValue=""><option value="" disabled>Elegí</option>{tipos.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</select></label>
            </div>
            <PaisProvincia provincias={provincias} required />
            <label>Ciudad o localidad<input name="ciudad" required maxLength={80} /></label>
          </Formulario>
          <p className="chica" style={{ margin: 0 }}><Link href="/mi-cuenta">Volver a mis reservas</Link></p>
        </div>
      </main>
    )
  }

  // Cada rol ve solo su parte del panel (recepción no ve ingresos; limpieza, solo su lista)
  const ruta = (await headers()).get('x-ruta') ?? '/business'
  if (!permitido(rol, ruta)) redirect(inicioDe(rol))

  const planes = await getPlanes(sb)
  // Prueba gratis en curso: el dueño ve cuántos días le quedan y cómo seguir
  const { data: sus } = rol === 'owner'
    ? await sb.from('subscriptions').select('status, current_period_end').eq('org_id', est.org_id).maybeSingle()
    : { data: null }
  const finPrueba = sus?.status === 'prueba' && sus.current_period_end ? new Date(sus.current_period_end).getTime() : 0
  const diasPrueba = finPrueba > Date.now() ? Math.ceil((finPrueba - Date.now()) / 86_400_000) : 0
  const prueba = diasPrueba > 0 && plan && (
    <p className={`aviso ${diasPrueba <= 5 ? 'info' : 'ok'} franja-prueba`} role="status">
      <span>{diasPrueba === 1 ? 'Último día' : `Te quedan ${diasPrueba} días`} de <strong>{plan.name}</strong> gratis. Después pasás solo al plan gratis, sin perder nada.</span>
      <Link className="btn chico" href="/business/plan">Seguir con {plan.name}</Link>
    </p>
  )
  const desde = (f: string) => (tiene(f) ? undefined : `Desde ${planQueIncluye(planes, f)?.name ?? 'otro plan'}`)
  // Solicitudes sin responder: se ven en el menú para no perder ninguna
  const { count: pendientes } = tiene('reservas')
    ? await sb.from('reservations').select('id', { count: 'exact', head: true }).eq('establishment_id', est.id).in('status', ['pendiente', 'sena_pendiente'])
    : { count: 0 }
  const { count: denuncias } = await sb.from('denuncias').select('id', { count: 'exact', head: true }).eq('establishment_id', est.id).eq('estado', 'abierta')
  const grupos = [
    rol === 'recepcion' ? { href: '/business/recepcion', texto: 'Recepción' } : { href: '/business', texto: 'Hoy' },
    { titulo: 'Reservas', siempreAbierto: true, items: [
      { href: '/business/reservas', texto: 'Reservas', candado: desde('reservas'), aviso: pendientes ?? 0 },
      { href: '/business/calendario', texto: 'Calendario', candado: desde('reservas') },
    ] },
    { titulo: 'Gestión', items: [
      { href: '/business/huespedes', texto: 'Huéspedes', candado: desde('crm'), ayuda: 'Quién viene, quién vuelve y cuánto gastó' },
      { href: '/business/cobros', texto: 'Cobrar señas', candado: desde('cobro_mp'), ayuda: 'El viajero paga la seña online con tu Mercado Pago' },
      { href: '/business/limpieza', texto: 'Limpieza del día', candado: desde('reservas'), ayuda: 'Qué unidades limpiar hoy según las salidas, y marcarlas listas' },
      { href: '/business/equipo', texto: 'Equipo: recepción y limpieza', candado: desde('equipo'), ayuda: 'Usuarios para tu personal: recepción ve reservas y llegadas; limpieza, solo su lista' },
    ] },
    { titulo: 'Mi alojamiento', items: [
      { href: '/business/alojamiento', texto: 'Datos y servicios' },
      { href: '/business/habitaciones', texto: 'Habitaciones', candado: desde('reservas') },
      { href: '/business/fotos', texto: 'Fotos', candado: desde('fotos') },
      { href: '/business/videos', texto: 'Videos tipo reel', candado: desde('videos') },
      { href: '/business/tarifas', texto: 'Precios por fecha y promos', candado: desde('tarifas') },
      { href: '/business/canales', texto: 'Booking, Airbnb y otros', candado: desde('canales') },
    ] },
    { titulo: 'Resultados', items: [
      { href: '/business/estadisticas', texto: 'Estadísticas', candado: desde('estadisticas_basicas') },
      { href: '/business/opiniones', texto: 'Opiniones', candado: desde('responder_resenas') },
      { href: '/business/denuncias', texto: 'Denuncias', aviso: denuncias ?? 0 },
    ] },
    { href: '/business/plan', texto: 'Mi plan' },
  ]
  // El menú muestra solo lo que el rol puede abrir
  type Item = { href: string; texto: string; candado?: string; aviso?: number; ayuda?: string }
  type Grupo = Item | { titulo: string; siempreAbierto?: boolean; items: Item[] }
  const visibles = (grupos as Grupo[]).flatMap((g): Grupo[] => {
    if ('items' in g) { const items = g.items.filter((i) => permitido(rol, i.href)); return items.length ? [{ ...g, items }] : [] }
    return permitido(rol, g.href) ? [g] : []
  })

  const menu = <NavPanel grupos={visibles} alojamientos={establecimientos.map(({ id, name }) => ({ id, name }))} actual={est.id} elegir={elegirAlojamiento} />
  const pie = (
    <div className="pie-lat">
          <span>{rol && rol !== 'owner' ? `${ROLES[rol].nombre} · ` : ''}Plan {plan?.name ?? '—'} · {est.status === 'publicado' ? 'Publicado' : est.status === 'suspendido' ? 'Suspendido' : 'Borrador'}</span>
          {est.status === 'publicado' && <Link href={`/alojamiento/${est.slug}`} target="_blank">Ver mi ficha pública</Link>}
          <Link href="/mi-cuenta">Mi cuenta</Link>
          <span className="idioma-panel" aria-label="Idioma del panel"><a href="/idioma?l=es&volver=/business" aria-current={pt ? undefined : 'true'} lang="es">ES</a> <a href="/idioma?l=pt&volver=/business" aria-current={pt ? 'true' : undefined} lang="pt">PT</a></span>
          <form action={salir}><button className="btn linea chico" type="submit" style={{ color: 'inherit' }}>Salir</button></form>
    </div>
  )

  return (
    <div className={`panel${pt ? ' pt-panel' : ''}`}>
      {traducir}
      <aside className="lateral">
        <Logo href={inicioDe(rol)} negativo />
        {menu}
        {pie}
      </aside>
      <header className="top-movil">
        <Logo href={inicioDe(rol)} negativo />
        <span>{est.name}</span>
      </header>
      <main id="contenido" tabIndex={-1} className="contenido">{prueba}{children}</main>
      {(rol === 'owner' || rol === 'admin') && <AsistentePanel pt={pt} />}
      <BarraMovil pendientes={pendientes ?? 0} soloLimpieza={rol === 'limpieza'} inicio={rol === 'recepcion' ? ['/business/recepcion', 'Recepción'] : ['/business', 'Hoy']}>{menu}{pie}</BarraMovil>
    </div>
  )
}
