import Link from 'next/link'
import Logo from './Logo'
import { textos } from '@/lib/idioma'
import AsistenteViajero from './AsistenteViajero'

export default async function Pie() {
  const { l, t } = await textos()
  return (
    <>
    <AsistenteViajero l={l} />
    <footer className="pie">
      <div className="grid">
        <div>
          <Logo negativo />
          <p style={{ margin: '.6em 0 0', maxWidth: '34ch' }}>{t({ es: 'Reservá directo, sin comisiones. Alojamientos de Argentina y Brasil.', en: 'Book direct, no commissions. Places to stay in Argentina and Brazil.', pt: 'Reserve direto, sem comissões. Hospedagens na Argentina e no Brasil.' })}</p>
        </div>
        <div><h3>{t({ es: 'Viajeros', en: 'Travelers', pt: 'Viajantes' })}</h3><ul>
          <li><Link href="/alojamientos">{t({ es: 'Buscar alojamiento', en: 'Find a stay', pt: 'Buscar hospedagem' })}</Link></li>
          <li><Link href="/#por-que">{t({ es: 'Por qué es más barato', en: 'Why it costs less', pt: 'Por que é mais barato' })}</Link></li>
          <li><Link href="/mi-cuenta">{t({ es: 'Mis reservas', en: 'My bookings', pt: 'Minhas reservas' })}</Link></li>
          <li><Link href="/mi-reserva">{t({ es: 'Seguí tu reserva sin cuenta', en: 'Track a booking (no account)', pt: 'Acompanhe sua reserva sem conta' })}</Link></li>
          <li><Link href="/#beneficios">{t({ es: 'Beneficios de tu cuenta', en: 'Account benefits', pt: 'Benefícios da conta' })}</Link></li>
        </ul></div>
        <div><h3>{t({ es: 'Alojamientos', en: 'For hosts (Spanish)', pt: 'Para anfitriões (espanhol)' })}</h3><ul>
          <li><Link href="/publicar-alojamiento">Sumá tu alojamiento</Link></li>
          <li><Link href="/publicar-alojamiento#calculadora">Calculadora</Link></li>
          <li><Link href="/publicar-alojamiento#planes">Planes</Link></li>
          <li><Link href="/business">Panel del alojamiento</Link></li>
        </ul></div>
        <div><h3>{t({ es: 'Cuenta', en: 'Account', pt: 'Conta' })}</h3><ul>
          <li><Link href="/login">{t({ es: 'Ingresar', en: 'Sign in', pt: 'Entrar' })}</Link></li>
          <li><Link href="/registro">{t({ es: 'Crear cuenta de viajero', en: 'Create a traveler account', pt: 'Criar conta de viajante' })}</Link></li>
          <li><Link href="/registro-establecimiento">Registrar mi alojamiento</Link></li>
          <li><Link href="/condiciones">{t({ es: 'Condiciones y pagos', en: 'Terms and payments', pt: 'Condições e pagamentos' })}</Link></li>
        </ul></div>
      </div>
      <div className="final"><span>© {new Date().getFullYear()} RentalMundo. {t({ es: 'Los alojamientos se quedan con el 100% de sus reservas.', en: 'Hosts keep 100% of every booking.', pt: 'Os anfitriões ficam com 100% de cada reserva.' })}</span><span>{t({ es: 'Descubrí. Reservá. Viajá.', en: 'Discover. Book. Travel.', pt: 'Descubra. Reserve. Viaje.' })}</span></div>
    </footer>
    </>
  )
}
