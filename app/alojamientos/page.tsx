import type { Metadata } from 'next'
import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Buscador from '@/components/Buscador'
import TarjetaAlojamiento, { type Resultado } from '@/components/TarjetaAlojamiento'
import { supabaseServidor } from '@/lib/supabase'
import { getCambio, getProvincias, getTipos } from '@/lib/datos'
import { textos } from '@/lib/idioma'
import { esFecha } from '@/lib/formato'

export const metadata: Metadata = {
  title: 'Buscar alojamientos',
  description: 'Hoteles, cabañas, departamentos y más en toda la Argentina. Reservá directo, sin comisiones.',
  alternates: { canonical: '/alojamientos' },
}

const POR_PAGINA = 24
type Params = Record<string, string | string[] | undefined>
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined

export default async function Alojamientos({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams
  const provincia = Number(uno(sp.provincia)) || undefined
  const ciudad = uno(sp.ciudad)?.slice(0, 60)
  const tipo = uno(sp.tipo)?.slice(0, 40)
  const huespedes = Math.min(Math.max(Number(uno(sp.huespedes)) || 0, 0), 30) || undefined
  const pagina = Math.max(Number(uno(sp.pagina)) || 1, 1)
  const entrada = esFecha(uno(sp.entrada)) ? uno(sp.entrada) : undefined
  const salida = esFecha(uno(sp.salida)) && entrada && uno(sp.salida)! > entrada ? uno(sp.salida) : undefined

  const sb = await supabaseServidor()
  const { l, t } = await textos()
  const [provincias, tipos, cambio, { data, error }] = await Promise.all([
    getProvincias(sb),
    getTipos(sb),
    getCambio(sb),
    sb.rpc('buscar_alojamientos', {
      p_provincia: provincia ?? null, p_ciudad: ciudad ?? null, p_tipo: tipo ?? null,
      p_huespedes: huespedes ?? null, p_limite: POR_PAGINA + 1, p_desde: (pagina - 1) * POR_PAGINA,
    }),
  ])
  const filas = (data ?? []) as Resultado[]
  const hayMas = filas.length > POR_PAGINA
  const resultados = filas.slice(0, POR_PAGINA)

  // Las fechas y huéspedes viajan a la ficha para precargar la consulta
  const consulta = new URLSearchParams({ ...(entrada ? { entrada } : {}), ...(salida ? { salida } : {}), ...(huespedes ? { huespedes: String(huespedes) } : {}) }).toString()
  const paginar = (n: number) => {
    const q = new URLSearchParams(Object.entries({ provincia, ciudad, tipo, huespedes, entrada, salida }).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]))
    q.set('pagina', String(n))
    return `/alojamientos?${q}`
  }
  const lugar = [ciudad, provincias.find((p) => p.id === provincia)?.name].filter(Boolean).join(', ')

  return (
    <>
      <Encabezado />
      <main className="banda" style={{ paddingTop: 24 }}>
        <div className="ancho" style={{ display: 'grid', gap: 28 }}>
          <h1 className="titulo">{lugar ? `${t({ es: 'Alojamientos en', en: 'Places to stay in', pt: 'Hospedagens em' })} ${lugar}` : t({ es: 'Alojamientos en toda la Argentina', en: 'Places to stay all over Argentina', pt: 'Hospedagens em toda a Argentina' })}</h1>
          <Buscador provincias={provincias} tipos={tipos} valores={{ provincia: provincia ? String(provincia) : '', ciudad, tipo, huespedes: huespedes ? String(huespedes) : undefined, entrada, salida }} />
          {error && <p className="aviso error">{t({ es: 'No pudimos cargar los resultados. Probá de nuevo en un momento.', en: 'We couldn’t load the results. Please try again in a moment.', pt: 'Não conseguimos carregar os resultados. Tente de novo em instantes.' })}</p>}
          {!error && resultados.length === 0 && (
            <div className="vacio">
              <h2 className="subtitulo">{t({ es: 'No encontramos alojamientos con esos filtros', en: 'No places match those filters', pt: 'Não encontramos hospedagens com esses filtros' })}</h2>
              <p>{t({ es: 'Probá buscar en toda la provincia, cambiar el tipo de alojamiento o la cantidad de huéspedes. Estamos sumando alojamientos de todo el país.', en: 'Try the whole province, another type of stay or a different number of guests. New places join every week.', pt: 'Tente buscar em toda a província, mudar o tipo de hospedagem ou a quantidade de hóspedes. Novas hospedagens chegam toda semana.' })}</p>
              <Link className="btn oscuro" href="/alojamientos">{t({ es: 'Ver todos los alojamientos', en: 'See all places', pt: 'Ver todas as hospedagens' })}</Link>
            </div>
          )}
          {resultados.length > 0 && (
            <>
              <p className="chica" style={{ margin: 0 }}>{t({ es: 'Los marcados como “Destacado” pagan por aparecer primero. Después aparecen los que ofrecen descuento a viajeros con cuenta ANDÁ.', en: '“Featured” places pay to appear first. Next come places offering a discount to travelers with an ANDÁ account.', pt: 'Os marcados como “Destaque” pagam para aparecer primeiro. Depois vêm os que oferecem desconto a viajantes com conta ANDÁ.' })}</p>
              <div className="grilla">{resultados.map((a) => <TarjetaAlojamiento key={a.slug} a={a} consulta={consulta ? `?${consulta}` : ''} l={l} cambio={cambio?.ars_per_usd} />)}</div>
            </>
          )}
          {(pagina > 1 || hayMas) && (
            <nav aria-label={t({ es: 'Páginas', en: 'Pages', pt: 'Páginas' })} style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              {pagina > 1 && <Link className="btn linea" href={paginar(pagina - 1)}>{t({ es: 'Anteriores', en: 'Previous', pt: 'Anteriores' })}</Link>}
              {hayMas && <Link className="btn linea" href={paginar(pagina + 1)}>{t({ es: 'Siguientes', en: 'Next', pt: 'Próximas' })}</Link>}
            </nav>
          )}
        </div>
      </main>
      <Pie />
    </>
  )
}
