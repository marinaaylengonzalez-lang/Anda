import { permanentRedirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase'
import { rutaDestino } from '@/lib/destinos'
import { Listado, metaListado } from './listado'

type Params = Record<string, string | string[] | undefined>
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined

export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }) {
  return metaListado(await searchParams)
}

/** Con provincia elegida, la búsqueda pasa a su dirección legible (/alojamientos/misiones/puerto-iguazu) y conserva el resto de los filtros. */
export default async function Alojamientos({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams
  const provincia = Number(uno(sp.provincia)) || undefined
  if (provincia) {
    const sb = await supabaseServidor()
    const { data: p } = await sb.from('provinces').select('slug').eq('id', provincia).maybeSingle()
    if (p?.slug) {
      const resto = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== 'provincia' && k !== 'ciudad' && uno(v)).map(([k, v]) => [k, uno(v)!]))
      permanentRedirect(`${rutaDestino(p.slug, uno(sp.ciudad)?.slice(0, 60))}${resto.size ? `?${resto}` : ''}`)
    }
  }
  return <Listado sp={sp} />
}
