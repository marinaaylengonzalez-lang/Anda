import Link from 'next/link'
import Formulario from '@/components/Formulario'
import { supabaseServidor } from '@/lib/supabase'
import { getPlanes, precioArs } from '@/lib/datos'
import { fecha } from '@/lib/formato'
import { cambiarEstadoAlojamiento, cambiarPlan, registrarCobro } from '../acciones'

type Fila = { id: string; name: string; slug: string; city: string | null; province: string | null; status: string; claimed: boolean; org_id: string
  plan_code: string | null; plan_name: string | null; sub_status: string | null; period_end: string | null; plan_vigente: string
  dueno_email: string | null; dueno_nombre: string | null; telefono: string | null; reservas_mes: number; descuento: number; created_at: string }

const FILTROS = { '': 'Todos', reales: 'Con dueño', pagos: 'Pagan', prueba: 'En prueba', borradores: 'Borradores', informativos: 'Informativos' } as const
const ESTADO_SUS: Record<string, string> = { activa: 'Activo', prueba: 'Prueba', pendiente_pago: 'Pago pendiente', vencida: 'Vencido', cancelada: 'Cancelado' }

export default async function Alojamientos({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  const { q = '', f = '' } = await searchParams
  const filtro = f in FILTROS ? f : ''
  const sb = await supabaseServidor()
  const [{ data }, planes] = await Promise.all([
    sb.rpc('admin_alojamientos', { p_buscar: q.trim().slice(0, 80) || null, p_filtro: filtro || null }),
    getPlanes(sb),
  ])
  const lista = (data ?? []) as Fila[]

  return (
    <>
      <header><div><h1>Alojamientos y planes</h1><p style={{ margin: '.4em 0 0' }}>Activá planes pagos o de prueba, registrá cobros y suspendé fichas. Se muestran hasta 300.</p></div></header>
      <form className="form" method="get" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
        <label style={{ flex: '1 1 260px' }}>Buscar<input name="q" defaultValue={q} placeholder="Nombre, ciudad o email del dueño" /></label>
        <label>Mostrar<select name="f" defaultValue={filtro}>{Object.entries(FILTROS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <button className="btn oscuro" type="submit">Buscar</button>
      </form>
      <p className="chica" style={{ margin: 0 }}>{lista.length} {lista.length === 1 ? 'alojamiento' : 'alojamientos'}</p>
      {lista.map((a) => (
        <details key={a.id} className="caja">
          <summary>
            <span>{a.name} · {[a.city, a.province].filter(Boolean).join(', ')}{!a.claimed && ' · informativo'}{a.status !== 'publicado' && ` · ${a.status}`}</span>
            <span>{a.plan_vigente}{a.sub_status && a.plan_code !== 'aparece' ? ` · ${ESTADO_SUS[a.sub_status] ?? a.sub_status}${a.period_end ? ` hasta ${fecha(a.period_end.slice(0, 10))}` : ''}` : ''}</span>
          </summary>
          <div style={{ display: 'grid', gap: 14 }}>
            <p style={{ margin: 0 }}>
              {a.claimed ? <>Dueño: <b>{a.dueno_nombre ?? '—'}</b> · {a.dueno_email ?? '—'}{a.telefono && <> · <a href={`https://wa.me/${a.telefono.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">{a.telefono}</a></>}</> : 'Perfil informativo administrado por RentalMundo'}
              <br /><span className="chica">Alta {fecha(a.created_at.slice(0, 10))} · {a.reservas_mes} reservas este mes{Number(a.descuento) > 0 && ` · descuento RentalMundo ${Number(a.descuento)}%`} · <Link href={`/alojamiento/${a.slug}`} target="_blank">Ver ficha</Link></span>
            </p>
            {a.claimed && (
              <div className="dos">
                <Formulario accion={cambiarPlan} boton="Aplicar plan">
                  <input type="hidden" name="org" value={a.org_id} />
                  <div className="fila">
                    <label>Plan<select name="plan" defaultValue={a.plan_code ?? 'aparece'}>{planes.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</select></label>
                    <label>Como<select name="estado" defaultValue="prueba"><option value="prueba">Prueba gratis</option><option value="activa">Pago / cortesía</option></select></label>
                    <label>Días<input name="dias" type="number" min={1} max={400} defaultValue={30} /></label>
                  </div>
                </Formulario>
                <Formulario accion={registrarCobro} boton="Registrar cobro">
                  <input type="hidden" name="org" value={a.org_id} />
                  <div className="fila">
                    <label>Plan<select name="plan" defaultValue={a.plan_code && a.plan_code !== 'aparece' ? a.plan_code : 'reserva'}>{planes.filter((p) => precioArs(p) > 0).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</select></label>
                    <label>Monto (ARS)<input name="monto" inputMode="numeric" required placeholder="30000" /></label>
                    <label>Meses<input name="meses" type="number" min={1} max={12} defaultValue={1} /></label>
                  </div>
                  <span className="ayuda">Suma los meses a partir del vencimiento actual y deja el cobro registrado.</span>
                </Formulario>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {a.status !== 'suspendido' && <Formulario accion={cambiarEstadoAlojamiento} boton="Suspender ficha" claseBoton="chico linea" className="rapido" confirmar={`¿Suspender ${a.name}? Deja de aparecer en RentalMundo.`}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="estado" value="suspendido" /></Formulario>}
              {a.status !== 'publicado' && <Formulario accion={cambiarEstadoAlojamiento} boton="Publicar" claseBoton="chico linea" className="rapido"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="estado" value="publicado" /></Formulario>}
            </div>
          </div>
        </details>
      ))}
    </>
  )
}
