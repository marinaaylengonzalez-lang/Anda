import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RentalMundo · Alojamientos sin comisiones',
    short_name: 'RentalMundo',
    description: 'Reservá directo con el alojamiento. Sin comisiones de por medio.',
    start_url: '/',
    display: 'standalone',
    background_color: '#073B68',
    theme_color: '#073B68',
    lang: 'es-AR',
    icons: [
      { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icono-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
    ],
  }
}
