import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'

export default function NoEncontrado() {
  return (
    <>
      <Encabezado />
      <main id="contenido" tabIndex={-1} className="banda"><div className="vacio ancho">
        <h1 className="titulo">No encontramos esta página</h1>
        <p>Puede que el alojamiento ya no esté publicado o que el enlace tenga un error.</p>
        <Link className="btn oscuro" href="/alojamientos">Buscar alojamientos</Link>
      </div></main>
      <Pie />
    </>
  )
}
