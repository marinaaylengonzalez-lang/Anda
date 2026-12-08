'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useId } from 'react'

export type Item = { href: string; texto: string; candado?: string; aviso?: number; ayuda?: string }
export type Grupo = { titulo: string; items: Item[]; siempreAbierto?: boolean } | Item

// La portada de cada panel (/business, /admin) solo se marca cuando estás justo ahí
const activo = (ruta: string, href: string) => (href.split('/').length <= 2 ? ruta === href : ruta === href || ruta.startsWith(href + '/'))

function Enlace({ i, ruta }: { i: Item; ruta: string }) {
  return (
    <Link href={i.href} aria-current={activo(ruta, i.href) ? 'page' : undefined}>
      <span>{i.texto}{i.ayuda && <small className="ayuda-menu">{i.ayuda}</small>}</span>
      {i.aviso ? <span className="aviso-num" aria-label={`${i.aviso} por atender`}>{i.aviso}</span> : null}
      {i.candado && <span className="candado">{i.candado}</span>}
    </Link>
  )
}

/** Menú del panel: lo diario arriba; la configuración del alojamiento agrupada en submenús que se abren y cierran. */
export default function NavPanel({ grupos, alojamientos, actual, elegir }: {
  grupos: Grupo[]
  alojamientos: { id: string; name: string }[]
  actual?: string
  elegir: (fd: FormData) => Promise<void>
}) {
  const ruta = usePathname()
  const id = useId() // el menú se dibuja dos veces (barra lateral y hoja del celular): cada select con su propio id
  return (
    <>
      {alojamientos.length > 1 && (
        <form action={elegir}>
          <label className="sr" htmlFor={id}>Alojamiento</label>
          <select id={id} name="est" defaultValue={actual} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
            {alojamientos.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </form>
      )}
      <nav aria-label="Panel" className="nav-panel">
        {grupos.map((g) => 'items' in g ? (
          <details key={g.titulo} className="grupo" open={g.siempreAbierto || g.items.some((i) => activo(ruta, i.href)) || undefined}>
            <summary>{g.titulo}</summary>
            <div>{g.items.map((i) => <Enlace key={i.href} i={i} ruta={ruta} />)}</div>
          </details>
        ) : <Enlace key={g.href} i={g} ruta={ruta} />)}
      </nav>
    </>
  )
}
