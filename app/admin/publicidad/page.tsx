import Link from 'next/link'
import { fecha } from '@/lib/formato'
import { supabaseServidor } from '@/lib/supabase'
import { urlFoto, urlVideo } from '@/lib/fotos'
import { SITIO } from '@/lib/seo'

type Fila = { id: string; name: string; slug: string; city: string | null; province: string | null; whatsapp: string | null; plan: string; fotos: string[]; videos: string[]; descuento: number | null; autorizo: string | null }

/** Material para las campañas en Instagram y Facebook: los alojamientos con plan que incluye publicidad en redes. */
export default async function Publicidad() {
  const sb = await supabaseServidor()
  const { data, error } = await sb.rpc('admin_publicidad')
  const lista = (data ?? []) as Fila[]
  // Enlace con UTM para medir en las estadísticas cuántas visitas trae cada campaña
  const enlace = (slug: string) => `${SITIO}/alojamiento/${slug}?utm_source=meta&utm_medium=paid_social&utm_campaign=rentalmundo`

  return (
    <>
      <header><div><h1>Publicidad en redes</h1><p style={{ margin: '.4em 0 0' }}>Alojamientos con plan que incluye salir en las campañas de RentalMundo. Usá sus fotos y videos y el enlace de cada ficha.</p></div></header>
      {error && <p className="aviso error" role="alert">{error.message}</p>}
      <p className="aviso info" style={{ margin: 0 }}>Al pedir el plan Pro, cada alojamiento autoriza el uso de su nombre, logo, fotos y videos en publicidad (queda registrada la fecha). Usá solo los que figuran como autorizados.</p>
      {lista.length === 0 ? <div className="vacio"><p>Todavía no hay alojamientos con este beneficio. Aparecen acá apenas pasan al plan que lo incluye.</p></div> : lista.map((a) => (
        <section key={a.id} className="tarjeta" style={{ display: 'grid', gap: 12 }} aria-label={a.name}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
            <div><h2 className="subtitulo" style={{ fontSize: 20 }}>{a.name}</h2><p className="chica" style={{ margin: 0 }}>{[a.city, a.province].filter(Boolean).join(', ')} · Plan {a.plan}{Number(a.descuento) > 0 ? ` · ${Number(a.descuento)}% de descuento para socios` : ''}</p>
              <p className="chica" style={{ margin: 0, fontWeight: 700, color: a.autorizo ? 'var(--exito)' : 'var(--error)' }}>{a.autorizo ? `Autorizó el uso en publicidad el ${fecha(a.autorizo.slice(0, 10))}` : 'Falta la autorización: no usar su material todavía'}</p></div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link className="btn linea chico" href={`/alojamiento/${a.slug}`} target="_blank">Ver ficha</Link>
              {a.whatsapp && <a className="btn linea chico" href={`https://wa.me/${a.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
            </div>
          </div>
          <label className="chica">Enlace para el anuncio<input readOnly value={enlace(a.slug)} /></label>
          {a.fotos.length === 0 && a.videos.length === 0 ? <p className="chica" style={{ margin: 0 }}>Todavía no subió fotos ni videos.</p> : (
            <div className="material">
              {a.videos.map((v) => <a key={v} href={urlVideo(v)} target="_blank" rel="noopener noreferrer" download><video src={urlVideo(v)} muted playsInline preload="metadata" aria-label={`Video de ${a.name}`} /><span>Video</span></a>)}
              {a.fotos.map((f, i) => <a key={f} href={urlFoto(f)} target="_blank" rel="noopener noreferrer" download>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={urlFoto(f)} alt={`Foto ${i + 1} de ${a.name}`} loading="lazy" /><span>Foto {i + 1}</span></a>)}
            </div>
          )}
        </section>
      ))}
    </>
  )
}
