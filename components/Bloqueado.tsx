import Link from 'next/link'

export default function Bloqueado({ funcion, plan, detalle }: { funcion: string; plan?: string; detalle: string }) {
  return (
    <div className="bloqueado">
      <h2 className="subtitulo">{funcion} está {plan ? `desde el plan ${plan}` : 'en otro plan'}</h2>
      <p style={{ margin: 0, maxWidth: '60ch' }}>{detalle}</p>
      <Link className="btn ambar" href="/business/plan">Ver planes</Link>
    </div>
  )
}
