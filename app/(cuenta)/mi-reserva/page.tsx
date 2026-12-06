import type { Metadata } from 'next'
import Consulta from './Consulta'

export const metadata: Metadata = { title: 'Seguí tu reserva', robots: { index: false } }

export default async function MiReserva({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams
  return (
    <>
      <h1 className="titulo" style={{ fontSize: 36 }}>Seguí tu reserva</h1>
      <p style={{ margin: 0 }}>Escribí el código que te dimos al reservar y el email que usaste.</p>
      <Consulta codigo={c && /^[A-Fa-f0-9]{8}$/.test(c) ? c.toUpperCase() : undefined} />
    </>
  )
}
