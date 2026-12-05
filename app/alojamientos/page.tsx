import type { Metadata } from 'next'
import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Buscador from '@/components/Buscador'
import TarjetaAlojamiento, { type Resultado } from '@/components/TarjetaAlojamiento'
import { supabaseServidor } from '@/lib/supabase'
import { getProvincias, getTipos } from '@/lib/datos'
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
  const [provincias, tipos, { data, error }] = await Promise.all([
    getProvincias(sb),
    getTipos(sb),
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
          <h1 className="titulo">{lugar ? `Alojamientos en ${lugar}` : 'Alojamientos en toda la Argentina'}</h1>
          <Buscador provincias={provincias} tipos={tipos} valores={{ provincia: provincia ? String(provincia) : '', ciudad, tipo, huespedes: huespedes ? String(huespedes) : undefined, entrada, salida }} />
          {error && <p className="aviso error">No pudimos cargar los resultados. Probá de nuevo en un momento.</p>}
          {!error && resultados.length === 0 && (
            <div className="vacio">
              <h2 className="subtitulo">No encontramos alojamientos con esos filtros</h2>
              <p>Probá buscar en toda la provincia, cambiar el tipo de alojamiento o la cantidad de huéspedes. Estamos sumando alojamientos de todo el país.</p>
              <Link className="btn oscuro" href="/alojamientos">Ver todos los alojamientos</Link>
            </div>
          )}
          {resultados.length > 0 && (
            <>
              <p className="chica" style={{ margin: 0 }}>Los alojamientos marcados como “Destacado” pagan por aparecer primero. El resto se ordena por actualización reciente.</p>
              <div className="grilla">{resultados.map((a) => <TarjetaAlojamiento key={a.slug} a={a} consulta={consulta ? `?${consulta}` : ''} />)}</div>
            </>
          )}
          {(pagina > 1 || hayMas) && (
            <nav aria-label="Páginas" style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              {pagina > 1 && <Link className="btn linea" href={paginar(pagina - 1)}>Anteriores</Link>}
              {hayMas && <Link className="btn linea" href={paginar(pagina + 1)}>Siguientes</Link>}
            </nav>
          )}
        </div>
      </main>
      <Pie />
    </>
  )
}
