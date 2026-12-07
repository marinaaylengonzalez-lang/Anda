import Link from 'next/link'
import Formulario from '@/components/Formulario'
import { supabaseServidor } from '@/lib/supabase'
import { fecha } from '@/lib/formato'
import { MOTIVOS_DENUNCIA } from '@/lib/denuncias'
import { resolverDenuncia } from '../acciones'

type D = { id: string; created_at: string; estado: string; motivo: string; grave: boolean; detalle: string; descargo: string | null; nota_admin: string | null
  reservation_code: string | null; contacto: string | null; alojamiento: string; slug: string; est_status: string; confirmadas: number; abiertas: number }
const VISTAS = { abierta: 'Abiertas', confirmada: 'Confirmadas', resuelta: 'Resueltas', descartada: 'Descartadas', todas: 'Todas' } as const

export default async function DenunciasAdmin({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver: v } = await searchParams
  const ver = (v && v in VISTAS ? v : 'abierta') as keyof typeof VISTAS
  const sb = await supabaseServidor()
  const { data, error } = await sb.rpc('admin_denuncias', { p_estado: ver })
  const lista = (data ?? []) as D[]
  return (
    <>
      <header><div><h1>Denuncias</h1><p style={{ margin: '.4em 0 0' }}>Regla interna (no publicarla así): una grave confirmada, o tres entre confirmadas y abiertas sin resolver por más de 15 días, suspenden el alojamiento automáticamente.</p></div></header>
      <nav aria-label="Filtrar denuncias" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{Object.entries(VISTAS).map(([k, t]) => <Link key={k} className={`btn chico ${k === ver ? 'oscuro' : 'linea'}`} href={`/admin/denuncias?ver=${k}`} aria-current={k === ver ? 'page' : undefined}>{t}</Link>)}</nav>
      {error && <p className="aviso error" role="alert">No pudimos cargar las denuncias.</p>}
      {lista.length === 0 ? <div className="vacio"><p>No hay denuncias en esta vista.</p></div> : lista.map((d) => (
        <section key={d.id} className="tarjeta" style={{ display: 'grid', gap: 8, borderLeft: d.grave ? '4px solid var(--error)' : undefined }}>
          <p style={{ margin: 0 }}><strong>{d.alojamiento}</strong> ({d.est_status}) · <Link href={`/alojamiento/${d.slug}`} target="_blank">ficha</Link> · {fecha(d.created_at.slice(0, 10))} · confirmadas {d.confirmadas}, abiertas {d.abiertas}</p>
          <p style={{ margin: 0 }}><b>{d.grave ? 'GRAVE · ' : ''}{MOTIVOS_DENUNCIA[d.motivo] ?? d.motivo}</b>{d.reservation_code ? ` · reserva ${d.reservation_code}` : ''} · {d.contacto ?? 'sin contacto'}</p>
          <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{d.detalle}</p>
          <p className="chica" style={{ margin: 0, whiteSpace: 'pre-line' }}>Descargo del alojamiento: {d.descargo ?? 'todavía no respondió'}</p>
          {d.nota_admin && <p className="chica" style={{ margin: 0 }}>Nota: {d.nota_admin}</p>}
          {d.estado === 'abierta' && (
            <Formulario accion={resolverDenuncia} boton="Cerrar denuncia" confirmar="¿Cerrar la denuncia así? Si es una confirmación, puede suspender el alojamiento.">
              <input type="hidden" name="id" value={d.id} />
              <div className="fila">
                <label>Resultado<select name="estado" required defaultValue=""><option value="" disabled>Elegí</option><option value="confirmada">Confirmada (cuenta para suspender)</option><option value="resuelta">Resuelta entre las partes</option><option value="descartada">Descartada (sin fundamento)</option></select></label>
                <label>Nota interna<input name="nota" maxLength={1000} /></label>
              </div>
            </Formulario>
          )}
        </section>
      ))}
    </>
  )
}
