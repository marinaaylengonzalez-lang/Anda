import type { NextConfig } from 'next'

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const dev = process.env.NODE_ENV !== 'production'

// Política de contenido: la página solo carga código de sí misma y de Leaflet (mapa, con integridad fija),
// y solo se conecta a Supabase y al buscador de direcciones del mapa. Next usa scripts en línea, por eso 'unsafe-inline'.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://unpkg.com${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://unpkg.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `media-src 'self' ${supabase}`,
  `connect-src 'self' ${supabase} ${supabase.replace('https://', 'wss://')} https://nominatim.openstreetmap.org`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  ...(dev ? [] : ['upgrade-insecure-requests']),
].join('; ')

const seguridad = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // La ubicación la usa el mapa del panel ("usar mi ubicación"), solo desde el propio sitio
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), interest-cohort=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
]

// Fotos del bucket público de Supabase: Next las sirve en el tamaño justo y en WebP
const hostFotos = supabase ? new URL(supabase).hostname : 'localhost'

const config: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: 'https', hostname: hostFotos, pathname: '/storage/v1/object/public/**' }],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    return [{ source: '/:path*', headers: seguridad }]
  },
}

export default config
