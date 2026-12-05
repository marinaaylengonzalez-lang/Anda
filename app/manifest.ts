import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ANDÁ · Alojamientos sin comisiones',
    short_name: 'ANDÁ',
    description: 'Reservá directo con el alojamiento. Sin comisiones de por medio.',
    start_url: '/',
    display: 'standalone',
    background_color: '#153A37',
    theme_color: '#153A37',
    lang: 'es-AR',
    icons: [
      { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icono-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
    ],
  }
}
