import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/business', '/mi-cuenta', '/auth', '/actualizar-clave', '/ir/', '/admin', '/idioma'] },
    sitemap: `${sitio}/sitemap.xml`,
  }
}
