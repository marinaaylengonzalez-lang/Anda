import type { Metadata } from 'next'
import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'

export const metadata: Metadata = {
  title: 'Condiciones de uso y pagos',
  description: 'Cómo funcionan las reservas, las señas con Mercado Pago, los planes, la publicidad del plan Pro y las denuncias en RentalMundo.',
  alternates: { canonical: '/condiciones' },
}

// v1.0 · Texto base: conviene que lo revise un abogado antes de lanzar los cobros.
export default function Condiciones() {
  return (
    <>
      <Encabezado />
      <main id="contenido" tabIndex={-1} className="banda" style={{ paddingTop: 32 }}>
        <article className="tarjeta legal" style={{ maxWidth: 760, margin: '0 auto', display: 'grid', gap: 12 }}>
          <h1 className="titulo" style={{ fontSize: 36 }}>Condiciones de uso y pagos</h1>
          <p className="chica" style={{ margin: 0 }}>Vigentes desde diciembre de 2026.</p>

          <h2>Qué es RentalMundo</h2>
          <p>RentalMundo es una vitrina y una herramienta de gestión para alojamientos de Argentina y Brasil. El viajero contrata la estadía directamente con el alojamiento. RentalMundo no es parte de ese contrato, no cobra comisión por reserva y no es agente de viajes.</p>

          <h2>Pagos y señas</h2>
          <p>Cuando un alojamiento cobra la seña con Mercado Pago, el pago se hace a la cuenta de Mercado Pago del propio alojamiento. Antes de pagar, el viajero ve el nombre del titular de esa cuenta. RentalMundo no recibe, no retiene y no transfiere el dinero de las reservas.</p>
          <p>El saldo, las devoluciones y las cancelaciones se rigen por la política de cancelación publicada en la ficha de cada alojamiento, y las resuelve el alojamiento. Los pagos con Mercado Pago tienen además las protecciones de Mercado Pago.</p>

          <h2>Planes para alojamientos</h2>
          <p>Los alojamientos pagan una suscripción mensual o anual en pesos según el plan elegido. Pueden cambiar o dejar el plan cuando quieran; al terminar el período pagado, la ficha pasa al plan gratis.</p>

          <h2>Plan Pro y publicidad</h2>
          <p>Al contratar el plan Pro, el alojamiento autoriza a RentalMundo a usar su nombre, logo, fotos y videos publicados en la plataforma en publicidad de RentalMundo en Instagram, Facebook y otros medios, con un enlace a su ficha. El alojamiento declara que tiene los derechos sobre ese material. La autorización dura mientras el plan esté activo; al darlo de baja no armamos publicidades nuevas con su material.</p>

          <h2>Denuncias y suspensión</h2>
          <p>Cualquier viajero con una reserva puede denunciar a un alojamiento por problemas serios. Escuchamos las dos versiones antes de decidir. Las denuncias graves comprobadas, o las que el alojamiento no resuelve, pueden llevar a suspender su publicación sin reintegro del plan. Hacer denuncias falsas también puede llevar a cerrar la cuenta de quien denuncia.</p>

          <h2>Contenido de las fichas</h2>
          <p>Cada alojamiento es responsable de que sus datos, precios, fotos y videos sean reales y propios. Podemos quitar contenido engañoso o de terceros sin autorización.</p>

          <p className="chica">¿Dudas? Escribinos desde tu panel o al WhatsApp de RentalMundo. <Link href="/">Volver al inicio</Link>.</p>
        </article>
      </main>
      <Pie />
    </>
  )
}
