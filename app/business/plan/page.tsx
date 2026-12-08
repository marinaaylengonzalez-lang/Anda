import Formulario from '@/components/Formulario'
import Planes from '@/components/Planes'
import { contextoNegocio } from '@/lib/negocio'
import { getCambio, getPlanes, precioArs } from '@/lib/datos'
import { ars, fechaLarga } from '@/lib/formato'
import { aceptarPublicidad, cancelarRenovacion, pedirPlan } from '../acciones'
import { planesMpListo } from '@/lib/mp-planes'
import Link from 'next/link'
import { incluidos, suma } from '@/lib/beneficios'
import { MESES_ANUAL } from '@/components/Planes'

// El plan Pro incluye salir en nuestras publicidades: se pide la autorización al contratarlo
const Autorizo = ({ requerido }: { requerido?: boolean }) => (
  <label className="check"><input type="checkbox" name="publicidad" value="si" required={requerido} />
    <span>{requerido ? '' : 'Si elegís Pro: '}autorizo a RentalMundo a usar el nombre, logo, fotos y videos de mi alojamiento en publicidad en Instagram, Facebook y otros medios, mientras el plan esté activo. Declaro que tengo los derechos sobre ese material. <Link href="/condiciones" target="_blank">Condiciones</Link></span>
  </label>
)

const ESTADO: Record<string, string> = { activa: 'Activa', prueba: 'Prueba gratis', pendiente_pago: 'Pago pendiente', vencida: 'Vencida', cancelada: 'Cancelada' }

// Email de la cuenta de Mercado Pago: tiene que ser el mismo con el que el dueño entra a Mercado Pago
const EmailMP = ({ email }: { email?: string }) => (
  <label>Email de tu cuenta de Mercado Pago<input name="mp_email" type="email" required maxLength={160} defaultValue={email} autoComplete="email" /></label>
)

export default async function MiPlan({ searchParams }: { searchParams: Promise<{ mp?: string }> }) {
  const { sb, est, plan, establecimientos } = await contextoNegocio()
  if (!est) return null
  const { mp } = await searchParams
  // Brasil paga por PIX (a mano) hasta que esté Mercado Pago Brasil
  const online = planesMpListo() && est.moneda !== 'BRL'
  const { data: { user } } = await sb.auth.getUser()
  const { data: renovacion } = await sb.from('mp_suscripciones').select('plan_code, periodo, monto').eq('org_id', est.org_id).eq('estado', 'authorized').order('created_at', { ascending: false }).limit(1).maybeSingle()
  const [planes, cambio, { data: sus }, { data: pedidos }] = await Promise.all([
    getPlanes(sb), getCambio(sb),
    sb.from('subscriptions').select('plan_code, status, current_period_end, grace_days').eq('org_id', est.org_id).maybeSingle(),
    sb.from('plan_requests').select('plan_code, status, created_at').eq('org_id', est.org_id).order('created_at', { ascending: false }).limit(5),
  ])
  const { data: org } = plan?.features.includes('publicidad_redes')
    ? await sb.from('organizations').select('publicidad_aceptada_at').eq('id', est.org_id).maybeSingle()
    : { data: null }
  const usados = establecimientos.filter((e) => e.org_id === est.org_id).length
  const otros = planes.filter((p) => p.code !== plan?.code)
  // El siguiente escalón: el plan de rango inmediato superior al actual
  const siguiente = plan ? planes.filter((p) => p.rank > plan.rank).sort((a, b) => a.rank - b.rank)[0] : undefined
  const nuevos = plan && siguiente ? suma(plan, siguiente) : []
  const diferencia = plan && siguiente ? precioArs(siguiente, cambio) - precioArs(plan, cambio) : 0

  return (
    <>
      <header><div><h1>Mi plan</h1><p style={{ margin: '.4em 0 0' }}>Comisión por reserva: <strong>$0</strong> en todos los planes.</p></div></header>
      <div className="kpis">
        <div className="kpi"><span>Plan vigente</span><strong>{plan?.name}</strong></div>
        <div className="kpi"><span>Precio</span><strong>{plan ? (precioArs(plan, cambio) ? ars(precioArs(plan, cambio)) : 'Gratis') : '—'}</strong></div>
        <div className="kpi"><span>Estado</span><strong>{sus ? ESTADO[sus.status] : 'Activa'}</strong></div>
        <div className="kpi"><span>Alojamientos</span><strong>{usados} de {plan?.max_establishments ?? 1}</strong></div>
      </div>
      {sus?.status === 'prueba' && sus.current_period_end && sus.plan_code === plan?.code ? <p className="aviso info" style={{ margin: 0 }}>Estás probando el plan {plan?.name} gratis hasta el {fechaLarga(sus.current_period_end.slice(0, 10))}. Después seguís con el plan gratis, sin perder nada de lo que cargaste. Si querés seguir con {plan?.name}, pedilo abajo.</p>
      : sus?.status !== 'prueba' && sus?.current_period_end && <p style={{ margin: 0 }}>Período pago hasta el {fechaLarga(sus.current_period_end.slice(0, 10))}. Si no se renueva, tenés {sus.grace_days} días de gracia; después se pausan las funciones pagas y tus datos quedan guardados.</p>}
      {sus?.status === 'prueba' && sus.plan_code !== plan?.code && <p className="aviso info">Terminó tu prueba gratis de {planes.find((p) => p.code === sus.plan_code)?.name ?? 'reservas'}. Seguís con el plan {plan?.name}, con todo lo que cargaste. Cuando quieras, volvé a activarlo abajo.</p>}
      {sus && sus.status !== 'prueba' && sus.plan_code !== plan?.code && <p className="aviso info">Tu suscripción al plan pago venció: por ahora funcionás con el plan {plan?.name}. Renovala para recuperar todas las funciones. Tus datos están intactos.</p>}

      {mp === 'volvio' && <p className="aviso ok" role="status">¡Gracias! Cuando Mercado Pago confirme el pago, tu plan se activa solo. Suele tardar unos minutos.</p>}
      {renovacion && (
        <section className="tarjeta" style={{ display: 'grid', gap: 10 }}>
          <p style={{ margin: 0 }}>Renovación automática con Mercado Pago: plan <strong>{planes.find((p) => p.code === renovacion.plan_code)?.name}</strong>, {ars(Number(renovacion.monto))} {renovacion.periodo === 'anual' ? 'por año' : 'por mes'}.</p>
          <Formulario accion={cancelarRenovacion} boton="Cancelar la renovación" claseBoton="linea chico" confirmar="¿Cancelar la renovación automática? Tu plan sigue hasta el final del período pagado y después pasa al plan gratis.">
            <span className="chica">Podés cancelarla cuando quieras, sin costo.</span>
          </Formulario>
        </section>
      )}
      {org && !org.publicidad_aceptada_at && (
        <section className="tarjeta" style={{ display: 'grid', gap: 10 }}>
          <p style={{ margin: 0 }}><strong>Para salir en nuestras publicidades necesitamos tu autorización.</strong> Sin ella no usamos tu material.</p>
          <Formulario accion={aceptarPublicidad} boton="Autorizar"><Autorizo requerido /></Formulario>
        </section>
      )}
      {plan && (
        <section className="tarjeta" aria-labelledby="t-incluye" style={{ display: 'grid', gap: 14 }}>
          <h2 id="t-incluye" className="subtitulo" style={{ fontSize: 22 }}>Lo que incluye tu plan {plan.name}</h2>
          <ul className="beneficios">{incluidos(plan).map((b) => (
            <li key={b.code}><span className="tilde" aria-hidden="true">✓</span><div><strong>{b.href ? <Link href={b.href}>{b.nombre}</Link> : b.nombre}</strong><span>{b.detalle(plan)}</span></div></li>
          ))}</ul>
        </section>
      )}

      {siguiente && nuevos.length > 0 && (
        <section className="tarjeta subir" aria-labelledby="t-subir" style={{ display: 'grid', gap: 14 }}>
          <div>
            <h2 id="t-subir" className="subtitulo" style={{ fontSize: 22 }}>Con {siguiente.name} sumás</h2>
            <p style={{ margin: '.3em 0 0' }}>{siguiente.tagline}{diferencia > 0 ? ` · ${ars(diferencia)} más por mes` : ''}</p>
          </div>
          <ul className="beneficios">{nuevos.map((b) => (
            <li key={b.nombre}><span className="tilde mas" aria-hidden="true">+</span><div><strong>{b.nombre}</strong><span>{b.detalle(siguiente)}</span></div></li>
          ))}</ul>
          <Formulario accion={pedirPlan} boton={online ? `Pagar ${siguiente.name} con Mercado Pago` : `Quiero el plan ${siguiente.name}`}>
            <input type="hidden" name="plan" value={siguiente.code} />
            <fieldset className="segmentos">
              <legend>Forma de pago</legend>
              <label><input type="radio" name="periodo" value="mensual" defaultChecked /><span>Mensual{precioArs(siguiente, cambio) ? ` · ${ars(precioArs(siguiente, cambio))}` : ''}</span></label>
              <label><input type="radio" name="periodo" value="anual" /><span>Anual{precioArs(siguiente, cambio) ? ` · ${ars(precioArs(siguiente, cambio) * MESES_ANUAL)} (2 meses gratis)` : ''}</span></label>
            </fieldset>

            {online && <EmailMP email={user?.email} />}
            {siguiente.code === 'pro' && <Autorizo requerido />}
            <input type="hidden" name="notes" value="Pedido desde Mi plan" />
          </Formulario>
        </section>
      )}

      <section className="tarjeta">
        <h2 className="subtitulo" style={{ fontSize: 22, marginBottom: 8 }}>Cambiar de plan</h2>
        <p style={{ marginTop: 0 }}>{online
          ? 'Pagás con tarjeta o dinero en cuenta de Mercado Pago y el plan se activa solo. Se renueva automáticamente y lo podés cancelar cuando quieras.'
          : est.moneda === 'BRL' ? 'Pedí el plan que querés y te mandamos los datos para pagar por PIX en reales, al cambio del día. Lo activamos apenas entra el pago.'
          : 'Pedí el plan que querés y te contactamos para activarlo y coordinar el pago en pesos.'}</p>
        <Formulario accion={pedirPlan} boton={online ? 'Pagar con Mercado Pago' : 'Pedir este plan'}>
          <div className="fila">
            <label>Plan<select name="plan" required defaultValue="">{[<option key="" value="" disabled>Elegí</option>, ...otros.map((p) => <option key={p.code} value={p.code}>{p.name} · {precioArs(p, cambio) ? `${ars(precioArs(p, cambio))} por mes` : 'Gratis'}</option>)]}</select></label>
            <label>Comentario (opcional)<input name="notes" maxLength={500} placeholder="Mejor horario para llamarte, dudas…" /></label>
          </div>
          <fieldset className="segmentos">
            <legend>Forma de pago</legend>
            <label><input type="radio" name="periodo" value="mensual" defaultChecked /><span>Mensual</span></label>
            <label><input type="radio" name="periodo" value="anual" /><span>Anual: 2 meses gratis</span></label>
          </fieldset>
          {online && <EmailMP email={user?.email} />}
          <Autorizo />
        </Formulario>
        {(pedidos ?? []).length > 0 && <ul className="chica">{(pedidos ?? []).map((p, i) => <li key={i}>{fechaLarga(p.created_at.slice(0, 10))}: pediste {planes.find((x) => x.code === p.plan_code)?.name} · {p.status}</li>)}</ul>}
      </section>
      <Planes planes={planes} cambio={cambio} actual={plan?.code} />
    </>
  )
}
