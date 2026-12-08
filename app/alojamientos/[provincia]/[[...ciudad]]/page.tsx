import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase'
import { textos } from '@/lib/idioma'
import { resumen } from '@/lib/seo'
import { COMO_RESERVAR, NOMBRE_DESTINO, rutaDestino, slugCiudad, textoDestino } from '@/lib/destinos'
import { Listado, metaListado } from '../../listado'

type Params = Record<string, string | string[] | undefined>
type Ruta = { params: Promise<{ provincia: string; ciudad?: string[] }>; searchParams: Promise<Params> }

/** Provincia y ciudad a partir de la dirección. La ciudad toma el nombre real de los alojamientos publicados. */
async function destino(params: Ruta['params']) {
  const { provincia, ciudad } = await params
  if (!/^[a-z0-9-]{2,60}$/.test(provincia) || (ciudad && (ciudad.length > 1 || !/^[a-z0-9-]{2,60}$/.test(ciudad[0])))) notFound()
  const sb = await supabaseServidor()
  const { data: p } = await sb.from('provinces').select('id, name, slug').eq('slug', provincia).maybeSingle()
  if (!p) notFound()
  const slug = ciudad?.[0]
  const { data: ests } = await sb.from('establishments').select('city, claimed').eq('province_id', p.id).eq('status', 'publicado').is('deleted_at', null).limit(2000)
  const propios = (ests ?? []).filter((e) => !slug || (e.city && slugCiudad(e.city).includes(slug)))
  const nombre = slug ? (propios.find((e) => e.city && slugCiudad(e.city) === slug)?.city ?? NOMBRE_DESTINO[`${p.slug}/${slug}`] ?? slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')) : undefined
  const texto = textoDestino(p.slug, slug)
  return {
    id: p.id, ruta: rutaDestino(p.slug, slug), texto,
    // Para buscar, el nombre sin guiones alcanza: la búsqueda ignora acentos y mayúsculas
    ciudad: slug ? (nombre ?? slug.replace(/-/g, ' ')) : undefined,
    // Se indexa si tiene texto propio o al menos un alojamiento reclamado (no solo perfiles informativos)
    indexable: !!texto || propios.some((e) => e.claimed),
  }
}

const filtros = (sp: Params, d: Awaited<ReturnType<typeof destino>>): Params => ({ ...sp, provincia: String(d.id), ciudad: d.ciudad })

export async function generateMetadata({ params, searchParams }: Ruta) {
  const [d, sp, { t }] = await Promise.all([destino(params), searchParams, textos()])
  return metaListado(filtros(sp, d), { ruta: d.ruta, indexable: d.indexable, descripcion: d.texto ? resumen(t(d.texto.parrafos[0])) : undefined })
}

export default async function Destino({ params, searchParams }: Ruta) {
  const [d, sp, { t }] = await Promise.all([destino(params), searchParams, textos()])
  const intro = d.texto && (
    <section className="texto-destino" aria-labelledby="t-destino">
      <h2 id="t-destino" className="subtitulo">{t(d.texto.titulo)}</h2>
      {d.texto.parrafos.map((x, i) => <p key={i}>{t(x)}</p>)}
      <p>{t(COMO_RESERVAR)}</p>
    </section>
  )
  return <Listado sp={filtros(sp, d)} ruta={d.ruta} intro={intro} />
}
