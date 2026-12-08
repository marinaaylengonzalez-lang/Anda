import type { Metadata } from 'next'
import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Buscador from '@/components/Buscador'
import BuscarIA from '@/components/BuscarIA'
import TarjetaAlojamiento, { type Resultado } from '@/components/TarjetaAlojamiento'
import { supabaseServidor } from '@/lib/supabase'
import { conMoneda, getCambio, getProvincias, getTipos } from '@/lib/datos'
import { textos, tipoEn } from '@/lib/idioma'
import JsonLd from '@/components/JsonLd'
import { alternos, LOCALE, MARCA, OG_IMAGEN, SITIO } from '@/lib/seo'
import { dinero, esFecha, noches } from '@/lib/formato'
import MapaResultados from '@/components/MapaResultados'


const POR_PAGINA = 24
type Params = Record<string, string | string[] | undefined>
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined

/**
 * Cada búsqueda por lugar o tipo es una página propia para Google ("Cabañas en Puerto Iguazú, Misiones").
 * Las que dependen de fechas, huéspedes, vista de mapa o páginas siguientes no se indexan: son variantes de la misma.
 */
export async function metaListado(sp: Params, opc: { ruta?: string; indexable?: boolean; descripcion?: string } = {}): Promise<Metadata> {
  const { l, t } = await textos()
  const sb = await supabaseServidor()
  const [provincias, tipos] = await Promise.all([getProvincias(sb), getTipos(sb)])
  const provincia = Number(uno(sp.provincia)) || undefined
  const ciudad = uno(sp.ciudad)?.slice(0, 60)
  const tipo = uno(sp.tipo)?.slice(0, 40)
  const prov = provincias.find((p) => p.id === provincia)
  const tip = tipos.find((x) => x.code === tipo)
  const lugar = [ciudad, prov?.name].filter(Boolean).join(', ')
  const que = tip ? (l === 'es' ? tip.name : tipoEn(l, tip.code)) : t({ es: 'Alojamientos', en: 'Places to stay', pt: 'Hospedagens' })
  const titulo = lugar ? `${que} ${t({ es: 'en', en: 'in', pt: 'em' })} ${lugar}` : `${que} ${t({ es: 'en Argentina y Brasil', en: 'in Argentina and Brazil', pt: 'na Argentina e no Brasil' })}`
  const descripcion = t({
    es: `${titulo}: compará precios y reservá directo con el alojamiento, sin comisión por reserva. Hablás por WhatsApp con quien te recibe.`,
    en: `${titulo}: compare prices and book directly with your host, with no booking commission. Chat on WhatsApp with the people who host you.`,
    pt: `${titulo}: compare preços e reserve direto com a hospedagem, sem comissão por reserva. Fale pelo WhatsApp com quem te recebe.`,
  })
  const limpia = new URLSearchParams(Object.entries({ provincia: prov ? String(prov.id) : undefined, ciudad, tipo: tip?.code }).filter(([, v]) => v) as [string, string][])
  const ruta = opc.ruta ? `${opc.ruta}${tip ? `?tipo=${tip.code}` : ''}` : `/alojamientos${limpia.size ? `?${limpia}` : ''}`
  const variante = ['entrada', 'salida', 'huespedes', 'vista', 'pagina'].some((k) => uno(sp[k]))
  return {
    title: titulo, description: opc.descripcion ?? descripcion, alternates: alternos(ruta, l),
    openGraph: { title: `${titulo} · ${MARCA}`, description: descripcion, url: ruta, type: 'website', locale: LOCALE[l], siteName: MARCA, images: [OG_IMAGEN] },
    robots: variante || opc.indexable === false ? { index: false, follow: true } : undefined,
  }
}
/** Listado de alojamientos. Con `ruta`, es una página de destino legible (provincia y ciudad van en la dirección). */
export async function Listado({ sp, ruta, intro }: { sp: Params; ruta?: string; intro?: React.ReactNode }) {
  const provincia = Number(uno(sp.provincia)) || undefined
  const ciudad = uno(sp.ciudad)?.slice(0, 60)
  const tipo = uno(sp.tipo)?.slice(0, 40)
  const huespedes = Math.min(Math.max(Number(uno(sp.huespedes)) || 0, 0), 30) || undefined
  const mapa = uno(sp.vista) === 'mapa'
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
      // Con fechas, solo aparecen los que tienen lugar (los que no cargaron habitaciones quedan al final)
      p_entrada: entrada && salida ? entrada : null, p_salida: entrada && salida ? salida : null,
    }),
  ])
  const filas = (data ?? []) as Resultado[]
  const hayMas = filas.length > POR_PAGINA
  const resultados = await conMoneda(sb, filas.slice(0, POR_PAGINA))

  // Las fechas y huéspedes viajan a la ficha para precargar la consulta
  const consulta = new URLSearchParams({ ...(entrada ? { entrada } : {}), ...(salida ? { salida } : {}), ...(huespedes ? { huespedes: String(huespedes) } : {}) }).toString()
  const paginar = (n: number) => {
    const q = new URLSearchParams(Object.entries({ ...(ruta ? {} : { provincia, ciudad }), tipo, huespedes, entrada, salida, vista: mapa ? 'mapa' : undefined }).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]))
    q.set('pagina', String(n))
    return `${ruta ?? '/alojamientos'}?${q}`
  }
  const vista = (m: boolean) => {
    const q = new URLSearchParams(Object.entries({ ...(ruta ? {} : { provincia, ciudad }), tipo, huespedes, entrada, salida }).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]))
    if (m) q.set('vista', 'mapa')
    return `${ruta ?? '/alojamientos'}${q.size ? `?${q}` : ''}`
  }
  const puntos = resultados.filter((a) => a.lat != null && a.lng != null).map((a) => ({
    slug: a.slug, name: a.name, lat: Number(a.lat), lng: Number(a.lng),
    precio: a.desde_ars != null ? dinero(a.desde_ars, a.moneda) : null, href: `/alojamiento/${a.slug}${consulta ? `?${consulta}` : ''}`,
  }))
  const lugar = [ciudad, provincias.find((p) => p.id === provincia)?.name].filter(Boolean).join(', ')

  // Lista de resultados para buscadores y asistentes de IA
  const lista = resultados.length > 0 && {
    '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: resultados.length,
    itemListElement: resultados.map((a, i) => ({ '@type': 'ListItem', position: (pagina - 1) * POR_PAGINA + i + 1, url: `${SITIO}/alojamiento/${a.slug}`, name: a.name })),
  }

  return (
    <>
      {lista && <JsonLd datos={lista} />}
      <Encabezado />
      <main id="contenido" tabIndex={-1} className="banda" style={{ paddingTop: 24 }}>
        <div className="ancho" style={{ display: 'grid', gap: 28 }}>
          <h1 className="titulo">{(() => {
            const tip = tipos.find((x) => x.code === tipo)
            const que = tip ? (l === 'es' ? tip.name : tipoEn(l, tip.code)) : t({ es: 'Alojamientos', en: 'Places to stay', pt: 'Hospedagens' })
            return lugar ? `${que} ${t({ es: 'en', en: 'in', pt: 'em' })} ${lugar}` : `${que} ${t({ es: 'en Argentina y Brasil', en: 'in Argentina and Brazil', pt: 'na Argentina e no Brasil' })}`
          })()}</h1>
          <Buscador provincias={provincias} tipos={tipos} valores={{ provincia: provincia ? String(provincia) : '', ciudad, tipo, huespedes: huespedes ? String(huespedes) : undefined, entrada, salida }} />
          <BuscarIA l={l} />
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
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
                <p className="chica" style={{ margin: 0, maxWidth: '70ch' }}>{t({ es: 'El orden depende del plan de cada alojamiento y de si ofrece descuento a viajeros con cuenta RentalMundo. “Destacado” y “Verificado” son alojamientos con plan pago.', en: 'Order depends on each property’s plan and on whether it offers a discount to travelers with an RentalMundo account. “Featured” and “Verified” places have a paid plan.', pt: 'A ordem depende do plano de cada hospedagem e de oferecer desconto a viajantes com conta RentalMundo. “Destaque” e “Verificado” têm plano pago.' })}</p>
                <nav aria-label={t({ es: 'Cómo ver los resultados', en: 'How to view results', pt: 'Como ver os resultados' })} style={{ display: 'flex', gap: 8 }}>
                  <Link className={`btn chico ${mapa ? 'linea' : 'oscuro'}`} href={vista(false)} aria-current={mapa ? undefined : 'page'}>{t({ es: 'Lista', en: 'List', pt: 'Lista' })}</Link>
                  <Link className={`btn chico ${mapa ? 'oscuro' : 'linea'}`} href={vista(true)} aria-current={mapa ? 'page' : undefined}>{t({ es: 'Mapa', en: 'Map', pt: 'Mapa' })}</Link>
                </nav>
              </div>
              {mapa && (puntos.length > 0
                ? <MapaResultados puntos={puntos} textoVer={t({ es: 'Ver alojamiento', en: 'See place', pt: 'Ver hospedagem' })} textoError={t({ es: 'No pudimos cargar el mapa. Podés ver los resultados en la lista.', en: 'We couldn’t load the map. You can still browse the list.', pt: 'Não conseguimos carregar o mapa. Veja os resultados na lista.' })} />
                : <p className="aviso info">{t({ es: 'Estos alojamientos todavía no marcaron su ubicación en el mapa.', en: 'These places haven’t set their location on the map yet.', pt: 'Estas hospedagens ainda não marcaram sua localização no mapa.' })}</p>)}
              {mapa && puntos.length > 0 && puntos.length < resultados.length && <p className="chica" style={{ margin: 0 }}>{t({ es: `${resultados.length - puntos.length} de estos alojamientos todavía no marcaron su ubicación: los ves en la lista de abajo.`, en: `${resultados.length - puntos.length} of these places haven’t set their location yet: see them in the list below.`, pt: `${resultados.length - puntos.length} destas hospedagens ainda não marcaram a localização: veja na lista abaixo.` })}</p>}
              <div className="grilla">{resultados.map((a) => <TarjetaAlojamiento key={a.slug} a={a} consulta={consulta ? `?${consulta}` : ''} l={l} cambio={cambio?.ars_per_usd} noches={entrada && salida ? noches(entrada, salida) : undefined} />)}</div>
            </>
          )}
          {(pagina > 1 || hayMas) && (
            <nav aria-label={t({ es: 'Páginas', en: 'Pages', pt: 'Páginas' })} style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              {pagina > 1 && <Link className="btn linea" href={paginar(pagina - 1)}>{t({ es: 'Anteriores', en: 'Previous', pt: 'Anteriores' })}</Link>}
              {hayMas && <Link className="btn linea" href={paginar(pagina + 1)}>{t({ es: 'Siguientes', en: 'Next', pt: 'Próximas' })}</Link>}
            </nav>
          )}
          {intro}
        </div>
      </main>
      <Pie />
    </>
  )
}
