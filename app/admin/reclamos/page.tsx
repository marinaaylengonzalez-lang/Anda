import Link from 'next/link'
import Formulario from '@/components/Formulario'
import { supabaseServidor } from '@/lib/supabase'
import { fecha } from '@/lib/formato'
import { aprobarReclamo, rechazarReclamo } from '../acciones'

type Reclamo = { id: string; created_at: string; status: string; role: string; phone: string; message: string | null; establecimiento: string; slug: string; ciudad: string | null; email: string; nombre: string | null }
const VISTAS = { pendiente: 'Pendientes', aprobado: 'Aprobados', rechazado: 'Rechazados' } as const

export default async function Reclamos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver: v } = await searchParams
  const ver = (v && v in VISTAS ? v : 'pendiente') as keyof typeof VISTAS
  const sb = await supabaseServidor()
  const { data } = await sb.rpc('admin_reclamos', { p_estado: ver })
  const lista = (data ?? []) as Reclamo[]
  return (
    <>
      <header><div><h1>Reclamos de fichas</h1><p style={{ margin: '.4em 0 0' }}>Dueños que piden el control de un perfil informativo del catálogo. Antes de aprobar, verificá por teléfono o con el email del alojamiento que de verdad lo representan.</p></div></header>
      <nav style={{ display: 'flex', gap: 8 }} aria-label="Filtrar">{Object.entries(VISTAS).map(([k, t]) => <Link key={k} className={`btn chico ${k === ver ? 'oscuro' : 'linea'}`} href={`?ver=${k}`}>{t}</Link>)}</nav>
      {lista.length === 0 ? <div className="vacio"><p>No hay reclamos {VISTAS[ver].toLowerCase()}.</p></div> : lista.map((r) => (
        <section key={r.id} className="tarjeta" style={{ display: 'grid', gap: 6 }}>
          <h2 className="subtitulo" style={{ fontSize: 20 }}><Link href={`/alojamiento/${r.slug}`} target="_blank">{r.establecimiento}</Link>{r.ciudad && ` · ${r.ciudad}`}</h2>
          <p style={{ margin: 0 }}><b>{r.nombre ?? 'Sin nombre'}</b> ({r.role}) · {r.email} · <a href={`https://wa.me/${r.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">{r.phone}</a></p>
          {r.message && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{r.message}</p>}
          <p className="chica" style={{ margin: 0 }}>Pedido el {fecha(r.created_at.slice(0, 10))}</p>
          {r.status === 'pendiente' && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Formulario accion={aprobarReclamo} boton="Aprobar y pasarle la ficha" claseBoton="chico oscuro" className="rapido" confirmar={`¿Pasar ${r.establecimiento} a la cuenta de ${r.email}?`}><input type="hidden" name="id" value={r.id} /></Formulario>
              <Formulario accion={rechazarReclamo} boton="Rechazar" claseBoton="chico linea" className="rapido" confirmar="¿Rechazar este reclamo?"><input type="hidden" name="id" value={r.id} /></Formulario>
            </div>
          )}
        </section>
      ))}
    </>
  )
}
