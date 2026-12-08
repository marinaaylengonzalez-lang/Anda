import Link from 'next/link'
import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { mpListo } from '@/lib/mercadopago'
import { configurarSena, desconectarMP } from '../acciones'

const ERRORES: Record<string, string> = {
  plan: 'Tu plan no incluye cobrar señas con Mercado Pago.',
  config: 'La conexión con Mercado Pago todavía no está habilitada en RentalMundo. Te avisamos cuando esté lista.',
  autorizacion: 'La autorización no se completó o venció. Probá conectar de nuevo.',
  mercadopago: 'Mercado Pago no respondió bien. Probá de nuevo en unos minutos.',
  guardar: 'No pudimos guardar la conexión. Probá de nuevo.',
}

export default async function Cobros({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('cobro_mp')) {
    const p = planQueIncluye(await getPlanes(sb), 'cobro_mp')
    return (<><header><h1>Cobrar señas</h1></header><Bloqueado funcion="Cobrar la seña con tu Mercado Pago" plan={p?.name} detalle="El viajero paga la seña online y la plata entra directo en tu cuenta de Mercado Pago. La reserva se actualiza sola y no tenés que andar pidiendo comprobantes." /></>)
  }
  const sp = await searchParams
  const { data } = await sb.rpc('mp_mi_cuenta', { p_org: est.org_id })
  const cuenta = data as { titular: string; sena_pct: number; conectada_at: string } | null

  return (
    <>
      <header><div><h1>Cobrar señas con Mercado Pago</h1><p style={{ margin: '.4em 0 0' }}>La seña entra directo en tu cuenta. RentalMundo no cobra comisión ni toca la plata.</p></div></header>
      {sp.ok && <p className="aviso ok" role="status">¡Listo! Tu Mercado Pago quedó conectado.</p>}
      {sp.error && ERRORES[sp.error] && <p className="aviso error" role="alert">{ERRORES[sp.error]}</p>}

      {cuenta ? (
        <section className="tarjeta" style={{ display: 'grid', gap: 14 }}>
          <p style={{ margin: 0 }}>Conectado a la cuenta de <strong>{cuenta.titular}</strong>. Los viajeros ven ese nombre antes de pagar.</p>
          <Formulario accion={configurarSena} boton="Guardar">
            <label>Seña que pedís<select name="sena_pct" defaultValue={String(cuenta.sena_pct)}>{[10, 20, 30, 40, 50, 100].map((n) => <option key={n} value={n}>{n === 100 ? 'El total (100%)' : `${n}% del total`}</option>)}</select></label>
          </Formulario>
          <Formulario accion={desconectarMP} boton="Desconectar Mercado Pago" claseBoton="linea chico" confirmar="¿Desconectar tu Mercado Pago? Los viajeros ya no van a poder pagar la seña online.">
            <span className="chica">Si cambiás de cuenta, desconectá y volvé a conectar.</span>
          </Formulario>
        </section>
      ) : (
        <section className="tarjeta" style={{ display: 'grid', gap: 12 }}>
          <p style={{ margin: 0 }}>Conectá tu cuenta en un paso: te llevamos a Mercado Pago, entrás con tu usuario y autorizás a RentalMundo a crear cobros a tu nombre. Nunca vemos tu clave.</p>
          {est.moneda !== 'ARS'
            ? <p className="aviso info" style={{ margin: 0 }}>Por ahora el cobro de señas con Mercado Pago es solo para alojamientos de Argentina. Para Brasil estamos sumando Mercado Pago Brasil y PIX.</p>
            : mpListo()
            ? <div><a className="btn" href="/api/mp/conectar">Conectar mi Mercado Pago</a></div>
            : <p className="aviso info" style={{ margin: 0 }}>{ERRORES.config}</p>}
        </section>
      )}

      <section className="tarjeta" style={{ display: 'grid', gap: 8 }}>
        <h2 className="subtitulo" style={{ fontSize: 20, margin: 0 }}>Cómo funciona</h2>
        <ol style={{ margin: 0, paddingLeft: '1.2em', display: 'grid', gap: 6 }}>
          <li>Te llega una solicitud. En <Link href="/business/reservas?ver=pendientes">Reservas</Link> tocás <b>Aceptar y pedir seña</b>.</li>
          <li>El viajero recibe un email con el botón para pagar con Mercado Pago (tarjeta, débito o dinero en cuenta).</li>
          <li>Cuando Mercado Pago aprueba el pago, la seña se registra sola y la reserva pasa a parcialmente pagada.</li>
        </ol>
        <p className="chica" style={{ margin: 0 }}>El viajero siempre ve a nombre de quién está la cuenta. Las devoluciones las hacés vos desde Mercado Pago, según tu política de cancelación. Si un viajero paga y no se le respeta la reserva, puede hacer una denuncia: las denuncias graves o que no se resuelven pueden suspender la publicación. Más detalles en las <Link href="/condiciones">condiciones</Link>.</p>
      </section>
    </>
  )
}
