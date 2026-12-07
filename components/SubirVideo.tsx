'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { MAX_VIDEO, TIPOS_VIDEO } from '@/lib/fotos'
import type { Estado } from '@/lib/errores'

const EXT: Record<string, string> = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }

/** Sube un video por vez directo al almacenamiento (la base valida plan y cupo) y lo registra con su texto. */
export default function SubirVideo({ est, registrar }: { est: string; registrar: (path: string, caption: string) => Promise<Estado> }) {
  const [estado, setEstado] = useState<Estado>(null)
  const [subiendo, setSubiendo] = useState(false)
  const router = useRouter()

  async function subir(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const archivo = (form.elements.namedItem('video') as HTMLInputElement).files?.[0]
    const caption = (form.elements.namedItem('caption') as HTMLInputElement).value
    if (!archivo) return setEstado({ error: 'Elegí un video.' })
    if (!TIPOS_VIDEO.includes(archivo.type)) return setEstado({ error: 'Ese formato no se puede subir: usá MP4, MOV o WebM.' })
    if (archivo.size > MAX_VIDEO) return setEstado({ error: `El video pesa ${Math.round(archivo.size / 1048576)} MB y el máximo es 50 MB. Recortalo o exportalo en menor calidad (1080p alcanza).` })

    setSubiendo(true)
    setEstado(null)
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)
    const path = `${est}/${crypto.randomUUID()}.${EXT[archivo.type]}`
    const { error } = await sb.storage.from('videos').upload(path, archivo, { contentType: archivo.type, cacheControl: '31536000', upsert: false })
    if (error) { setSubiendo(false); return setEstado({ error: 'No pudimos subir el video. Revisá tu conexión, tu plan o el cupo de videos.' }) }
    const r = await registrar(path, caption)
    if (r?.error) await sb.storage.from('videos').remove([path])
    setSubiendo(false)
    setEstado(r)
    if (r?.ok) { form.reset(); router.refresh() }
  }

  return (
    <form className="form" onSubmit={subir}>
      <label>Video vertical (MP4, MOV o WebM, hasta 50 MB)
        <input name="video" type="file" accept={TIPOS_VIDEO.join(',')} required disabled={subiendo} />
        <span className="ayuda">Grabalo con el celular en vertical, de 15 a 60 segundos: la pileta, el desayuno, la vista al despertar.</span>
      </label>
      <label>Texto corto (opcional)<input name="caption" maxLength={140} placeholder="Ej.: Amanecer desde la cabaña deluxe" disabled={subiendo} /></label>
      {estado?.error && <p className="aviso error" role="alert">{estado.error}</p>}
      {estado?.ok && <p className="aviso ok" role="status">{estado.ok}</p>}
      <div><button className="btn oscuro" type="submit" disabled={subiendo}>{subiendo ? 'Subiendo… no cierres la página' : 'Subir video'}</button></div>
    </form>
  )
}
