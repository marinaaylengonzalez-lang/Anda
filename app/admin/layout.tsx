import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import Logo from '@/components/Logo'
import NavPanel from '@/components/NavPanel'
import { usuarioActual } from '@/lib/supabase'
import { VERSION_BASE } from '@/lib/version'
import { salir } from '../(cuenta)/acciones'

export const metadata: Metadata = { title: 'Administración RentalMundo', robots: { index: false } }

async function nada() { 'use server' }

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const { sb, user } = await usuarioActual()
  if (!user) redirect('/login?volver=/admin')
  const { data: perfil } = await sb.from('profiles').select('is_admin').eq('id', user.id).maybeSingle()
  if (!perfil?.is_admin) notFound()
  // Red de seguridad: si el código espera una migración que no se corrió, se avisa acá
  const { data: base } = await sb.rpc('version_base')
  const faltaMigracion = typeof base !== 'number' || base < VERSION_BASE
  const items = [
    { href: '/admin', texto: 'Resumen' },
    { href: '/admin/alojamientos', texto: 'Alojamientos y planes' },
    { href: '/admin/pedidos', texto: 'Pedidos de plan' },
    { href: '/admin/reclamos', texto: 'Reclamos de fichas' },
    { href: '/admin/cobros', texto: 'Cobros de planes' },
    { href: '/admin/denuncias', texto: 'Denuncias' },
    { href: '/admin/publicidad', texto: 'Publicidad en redes' },
  ]
  return (
    <div className="panel">
      <aside className="lateral">
        <Logo href="/admin" negativo />
        <NavPanel grupos={items} alojamientos={[]} elegir={nada} />
        <div className="pie-lat">
          <span>Administración</span>
          <Link href="/business">Panel de alojamiento</Link>
          <Link href="/">Ver la web</Link>
          <form action={salir}><button className="btn linea chico" type="submit" style={{ color: 'inherit' }}>Salir</button></form>
        </div>
      </aside>
      <main id="contenido" tabIndex={-1} className="contenido">
        {faltaMigracion && <p className="aviso error" role="alert">La base está en la versión {typeof base === 'number' ? base : 'anterior a 18'} y el código espera la {VERSION_BASE}. Corré en Supabase las migraciones que faltan, en orden, hasta la {String(VERSION_BASE).padStart(3, '0')}.</p>}
        {children}
      </main>
    </div>
  )
}
