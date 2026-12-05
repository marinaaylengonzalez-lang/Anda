/** URL pública de una foto del bucket `fotos` (sirve en servidor y navegador). */
export const urlFoto = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos/${path.split('/').map(encodeURIComponent).join('/')}`

export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_FOTO = 5 * 1024 * 1024
