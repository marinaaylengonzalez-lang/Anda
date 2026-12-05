import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import './globals.css'

const archivo = localFont({
  src: './fonts/archivo.woff2',
  weight: '100 900',
  variable: '--fuente',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
})

const SITIO = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: { default: 'ANDÁ · Alojamientos de toda la Argentina, sin comisiones', template: '%s · ANDÁ' },
  description: 'Reservá directo con el alojamiento. ANDÁ no cobra comisión por reserva: hoteles, cabañas y departamentos de todo el país.',
  applicationName: 'ANDÁ',
  openGraph: { type: 'website', locale: 'es_AR', siteName: 'ANDÁ' },
}

export const viewport: Viewport = { themeColor: '#153A37', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={archivo.variable}>
      <body>{children}</body>
    </html>
  )
}
