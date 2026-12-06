import type { Metadata } from 'next'
import Link from 'next/link'
import Logo from '@/components/Logo'
import NavPanel from '@/components/NavPanel'
import Formulario from '@/components/Formulario'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, getProvincias, getTipos, planQueIncluye } from '@/lib/datos'
import { elegirAlojamiento, crearMiAlojamiento } from './acciones'
import { salir } from '../(cuenta)/acciones'

export const metadata: Metadata = { title: 'Panel del alojamiento', robots: { index: false } }

export default async function LayoutNegocio({ children }: { children: React.ReactNode }) {
  const { sb, establecimientos, est, plan, tiene } = await contextoNegocio()

  if (!est) {
    const [provincias, tipos] = await Promise.all([getProvincias(sb), getTipos(sb)])
    return (
      <main className="banda">
        <div className="tarjeta" style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 16 }}>
          <Logo negativo />
          <h1 className="titulo" style={{ fontSize: 34 }}>Sumá tu alojamiento</h1>
          <p style={{ margin: 0 }}>Tu cuenta todavía no tiene un alojamiento. Cargalo gratis y después completás la ficha desde el panel.</p>
          <Formulario accion={crearMiAlojamiento} boton="Crear mi alojamiento">
            <label>Nombre del alojamiento<input name="nombre" required minLength={2} maxLength={120} /></label>
            <div className="fila">
              <label>Tipo<select name="tipo" required defaultValue=""><option value="" disabled>Elegí</option>{tipos.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</select></label>
              <label>Provincia<select name="provincia" required defaultValue=""><option value="" disabled>Elegí</option>{provincias.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            </div>
            <label>Ciudad o localidad<input name="ciudad" required maxLength={80} /></label>
          </Formulario>
          <p className="chica" style={{ margin: 0 }}><Link href="/mi-cuenta">Volver a mis reservas</Link></p>
        </div>
      </main>
    )
  }

  const planes = await getPlanes(sb)
  const desde = (f: string) => (tiene(f) ? undefined : `Desde ${planQueIncluye(planes, f)?.name ?? 'otro plan'}`)
  const items = [
    { href: '/business', texto: 'Inicio' },
    { href: '/business/alojamiento', texto: 'Mi alojamiento' },
    { href: '/business/fotos', texto: 'Fotos', candado: desde('fotos') },
    { href: '/business/reservas', texto: 'Reservas', candado: desde('reservas') },
    { href: '/business/calendario', texto: 'Calendario', candado: desde('reservas') },
    { href: '/business/habitaciones', texto: 'Habitaciones', candado: desde('reservas') },
    { href: '/business/tarifas', texto: 'Tarifas y promociones', candado: desde('tarifas') },
    { href: '/business/canales', texto: 'Booking, Airbnb y otros', candado: desde('canales') },
    { href: '/business/opiniones', texto: 'Opiniones', candado: desde('responder_resenas') },
    { href: '/business/huespedes', texto: 'Huéspedes', candado: desde('crm') },
    { href: '/business/estadisticas', texto: 'Estadísticas', candado: desde('estadisticas_basicas') },
    { href: '/business/plan', texto: 'Mi plan' },
  ]

  return (
    <div className="panel">
      <aside className="lateral">
        <Logo href="/business" negativo />
        <NavPanel items={items} alojamientos={establecimientos.map(({ id, name }) => ({ id, name }))} actual={est.id} elegir={elegirAlojamiento} />
        <div className="pie-lat">
          <span>Plan {plan?.name ?? '—'} · {est.status === 'publicado' ? 'Publicado' : est.status === 'suspendido' ? 'Suspendido' : 'Borrador'}</span>
          {est.status === 'publicado' && <Link href={`/alojamiento/${est.slug}`} target="_blank">Ver mi ficha pública</Link>}
          <Link href="/mi-cuenta">Mi cuenta</Link>
          <form action={salir}><button className="btn linea chico" type="submit" style={{ color: 'inherit' }}>Salir</button></form>
        </div>
      </aside>
      <main className="contenido">{children}</main>
    </div>
  )
}
