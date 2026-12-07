/** URL pública de una foto del bucket `fotos` (sirve en servidor y navegador). */
export const urlFoto = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos/${path.split('/').map(encodeURIComponent).join('/')}`

export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_FOTO = 5 * 1024 * 1024

/** URL pública de un video del bucket `videos`. */
export const urlVideo = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/videos/${path.split('/').map(encodeURIComponent).join('/')}`

export const TIPOS_VIDEO = ['video/mp4', 'video/quicktime', 'video/webm']
export const MAX_VIDEO = 50 * 1024 * 1024
