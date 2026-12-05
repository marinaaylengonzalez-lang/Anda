'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Item = { href: string; texto: string; candado?: string }

export default function NavPanel({ items, alojamientos, actual, elegir }: {
  items: Item[]
  alojamientos: { id: string; name: string }[]
  actual?: string
  elegir: (fd: FormData) => Promise<void>
}) {
  const ruta = usePathname()
  return (
    <>
      {alojamientos.length > 1 && (
        <form action={elegir}>
          <label className="sr" htmlFor="elegir-est">Alojamiento</label>
          <select id="elegir-est" name="est" defaultValue={actual} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
            {alojamientos.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </form>
      )}
      <nav aria-label="Panel">
        {items.map((i) => (
          <Link key={i.href} href={i.href} aria-current={ruta === i.href ? 'page' : undefined}>
            {i.texto}{i.candado && <span className="candado">{i.candado}</span>}
          </Link>
        ))}
      </nav>
    </>
  )
}
