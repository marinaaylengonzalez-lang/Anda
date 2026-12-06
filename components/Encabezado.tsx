import Link from 'next/link'
import Logo from './Logo'
import { Suspense } from 'react'
import ElegirIdioma from './ElegirIdioma'
import { usuarioActual } from '@/lib/supabase'
import { textos } from '@/lib/idioma'

/** Encabezado público. Muestra el acceso según quién está conectado. */
export default async function Encabezado({ flotante = false }: { flotante?: boolean }) {
  const { sb, user } = await usuarioActual()
  const { l, t } = await textos()
  let esAlojamiento = false
  if (user) {
    const { data } = await sb.from('profiles').select('account_type').eq('id', user.id).maybeSingle()
    esAlojamiento = data?.account_type === 'alojamiento'
  }
  const enlaces = (
    <nav className="nav" aria-label="Principal">
      <Link href="/alojamientos">{t({ es: 'Buscar alojamiento', en: 'Find a stay', pt: 'Buscar hospedagem' })}</Link>
      <Link href="/#por-que">{t({ es: 'Por qué es más barato', en: 'Why it costs less', pt: 'Por que é mais barato' })}</Link>
      {user ? (
        <>
          <Link href="/mi-cuenta">{t({ es: 'Mis reservas', en: 'My bookings', pt: 'Minhas reservas' })}</Link>
          {esAlojamiento && <Link className="btn" href="/business">Mi panel</Link>}
          {!esAlojamiento && l === 'es' && <Link className="btn" href="/publicar-alojamiento">Sumá tu alojamiento</Link>}
        </>
      ) : (
        <>
          <Link href="/login">{t({ es: 'Ingresar', en: 'Sign in', pt: 'Entrar' })}</Link>
          {l === 'es' ? <Link className="btn" href="/publicar-alojamiento">Sumá tu alojamiento</Link> : <Link className="btn" href="/registro">{t({ es: '', en: 'Create account', pt: 'Criar conta' })}</Link>}
        </>
      )}
      <Suspense fallback={null}><ElegirIdioma actual={l} /></Suspense>
    </nav>
  )
  return (
    <header className={`top${flotante ? ' flotante' : ''}`}>
      <Logo />
      {enlaces}
      <details className="menu-movil">
        <summary>{t({ es: 'Menú', en: 'Menu', pt: 'Menu' })}</summary>
        {enlaces}
      </details>
    </header>
  )
}
