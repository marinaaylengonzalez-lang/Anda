import Link from 'next/link'

export default function Pie() {
  return (
    <footer className="pie">
      <div className="grid">
        <div>
          <Link className="logo" href="/">ANDÁ</Link>
          <p style={{ margin: '.6em 0 0', maxWidth: '34ch' }}>Reservá directo, sin comisiones. Alojamientos de toda la Argentina.</p>
        </div>
        <div><h3>Viajeros</h3><ul>
          <li><Link href="/alojamientos">Buscar alojamiento</Link></li>
          <li><Link href="/#por-que">Por qué es más barato</Link></li>
          <li><Link href="/mi-cuenta">Mis reservas</Link></li>
          <li><Link href="/mi-reserva">Seguí tu reserva sin cuenta</Link></li>
          <li><Link href="/#beneficios">Beneficios de tu cuenta</Link></li>
        </ul></div>
        <div><h3>Alojamientos</h3><ul>
          <li><Link href="/publicar-alojamiento">Sumá tu alojamiento</Link></li>
          <li><Link href="/publicar-alojamiento#calculadora">Calculadora</Link></li>
          <li><Link href="/publicar-alojamiento#planes">Planes</Link></li>
          <li><Link href="/business">Panel del alojamiento</Link></li>
        </ul></div>
        <div><h3>Cuenta</h3><ul>
          <li><Link href="/login">Ingresar</Link></li>
          <li><Link href="/registro">Crear cuenta de viajero</Link></li>
          <li><Link href="/registro-establecimiento">Registrar mi alojamiento</Link></li>
        </ul></div>
      </div>
      <div className="final"><span>© {new Date().getFullYear()} ANDÁ. Los alojamientos se quedan con el 100% de sus reservas.</span><span>Descubrí. Viajá. Reservá.</span></div>
    </footer>
  )
}
