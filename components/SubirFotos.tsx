'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { MAX_FOTO, TIPOS_FOTO } from '@/lib/fotos'
import type { Estado } from '@/lib/errores'

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/** Sube las fotos directo al almacenamiento (la base valida plan y cupo) y después las registra en la ficha. */
export default function SubirFotos({ est, cupo, registrar }: { est: string; cupo: number | null; registrar: (path: string) => Promise<Estado> }) {
  const [estado, setEstado] = useState<Estado>(null)
  const [subiendo, setSubiendo] = useState(false)
  const router = useRouter()

  async function subir(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('fotos') as HTMLInputElement
    const archivos = Array.from(input.files ?? [])
    if (!archivos.length) return setEstado({ error: 'Elegí al menos una foto.' })
    const malos = archivos.filter((f) => !TIPOS_FOTO.includes(f.type) || f.size > MAX_FOTO)
    if (malos.length) return setEstado({ error: `Estas fotos no se pueden subir (solo JPG, PNG o WebP de hasta 5 MB): ${malos.map((f) => f.name).join(', ')}` })
    if (cupo != null && archivos.length > cupo) return setEstado({ error: `Tu plan te deja subir ${cupo} foto${cupo === 1 ? '' : 's'} más.` })

    setSubiendo(true)
    setEstado(null)
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)
    let ok = 0
    for (const f of archivos) {
      const path = `${est}/${crypto.randomUUID()}.${EXT[f.type]}`
      const { error } = await sb.storage.from('fotos').upload(path, f, { contentType: f.type, cacheControl: '31536000', upsert: false })
      if (error) { setEstado({ error: `No pudimos subir ${f.name}. Revisá tu plan o el cupo de fotos.` }); break }
      const r = await registrar(path)
      if (r?.error) { await sb.storage.from('fotos').remove([path]); setEstado(r); break }
      ok++
    }
    setSubiendo(false)
    if (ok) { setEstado((s) => s?.error ? s : { ok: `Subiste ${ok} foto${ok === 1 ? '' : 's'}.` }); input.value = ''; router.refresh() }
  }

  return (
    <form className="form" onSubmit={subir}>
      <label>Elegí fotos (JPG, PNG o WebP, hasta 5 MB cada una)
        <input name="fotos" type="file" accept={TIPOS_FOTO.join(',')} multiple required disabled={subiendo || cupo === 0} />
      </label>
      {estado?.error && <p className="aviso error" role="alert">{estado.error}</p>}
      {estado?.ok && <p className="aviso ok" role="status">{estado.ok}</p>}
      <div><button className="btn oscuro" type="submit" disabled={subiendo || cupo === 0}>{subiendo ? 'Subiendo…' : 'Subir fotos'}</button></div>
    </form>
  )
}
