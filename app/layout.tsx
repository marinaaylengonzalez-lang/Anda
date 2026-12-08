import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import { idioma, IDIOMAS } from '@/lib/idioma'

// Inter (SIL Open Font License), servida desde el propio sitio
const inter = localFont({ src: './fonts/inter.woff2', weight: '100 900', variable: '--fuente', display: 'swap' })

const SITIO = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: { default: 'RentalMundo · Alojamientos en Argentina y Brasil, sin comisiones', template: '%s · RentalMundo' },
  description: 'Reservá directo con el alojamiento. RentalMundo no cobra comisión por reserva: hoteles, cabañas y departamentos de todo el país.',
  applicationName: 'RentalMundo',
  openGraph: { type: 'website', locale: 'es_AR', siteName: 'RentalMundo', images: [{ url: '/og-rentalmundo-es.jpg', width: 1200, height: 630, alt: 'RentalMundo · Viajes, estadías y experiencias' }] },
  twitter: { card: 'summary_large_image' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = { themeColor: '#073B68', width: 'device-width', initialScale: 1 }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const l = await idioma()
  return (
    <html lang={IDIOMAS.find((i) => i.code === l)?.html ?? 'es-AR'} className={inter.variable}>
      <body>
        {/* Para teclado y lectores de pantalla: salta el menú y va directo a lo importante */}
        <a className="saltar" href="#contenido">Saltar al contenido</a>
        {children}
      </body>
    </html>
  )
}
