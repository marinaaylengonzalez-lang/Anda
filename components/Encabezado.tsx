import Link from 'next/link'
import Logo from './Logo'
import { usuarioActual } from '@/lib/supabase'

/** Encabezado público. Muestra el acceso según quién está conectado. */
export default async function Encabezado({ flotante = false }: { flotante?: boolean }) {
  const { sb, user } = await usuarioActual()
  let esAlojamiento = false
  if (user) {
    const { data } = await sb.from('profiles').select('account_type').eq('id', user.id).maybeSingle()
    esAlojamiento = data?.account_type === 'alojamiento'
  }
  const enlaces = (
    <nav className="nav" aria-label="Principal">
      <Link href="/alojamientos">Buscar alojamiento</Link>
      <Link href="/#por-que">Por qué es más barato</Link>
      {user ? (
        <>
          <Link href="/mi-cuenta">Mis reservas</Link>
          {esAlojamiento && <Link className="btn" href="/business">Mi panel</Link>}
          {!esAlojamiento && <Link className="btn" href="/publicar-alojamiento">Sumá tu alojamiento</Link>}
        </>
      ) : (
        <>
          <Link href="/login">Ingresar</Link>
          <Link className="btn" href="/publicar-alojamiento">Sumá tu alojamiento</Link>
        </>
      )}
    </nav>
  )
  return (
    <header className={`top${flotante ? ' flotante' : ''}`}>
      <Logo />
      {enlaces}
      <details className="menu-movil">
        <summary>Menú</summary>
        {enlaces}
      </details>
    </header>
  )
}
