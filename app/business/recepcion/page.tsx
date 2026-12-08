import Link from 'next/link'
import ListaDia from '@/components/ListaDia'
import AvisosCelular from '@/components/AvisosCelular'
import { clavePublicaPush } from '@/lib/push'
import { contextoNegocio } from '@/lib/negocio'
import { hoyAR } from '@/lib/formato'
import { movimientosDelDia } from '@/lib/operacion'

/** Pantalla de recepción: lo que pasa hoy en el mostrador, sin ingresos ni ajustes del alojamiento. */
export default async function Recepcion() {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('reservas')) return <><header><h1>Recepción</h1></header><p className="aviso info">El plan de este alojamiento no incluye reservas. Avisale al dueño.</p></>
  const dia = await movimientosDelDia(sb, est.id)
  const hoy = hoyAR()

  return (
    <>
      <header>
        <div><p className="chica" style={{ margin: 0, textTransform: 'capitalize' }}>{new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(hoy + 'T00:00:00Z'))}</p><h1>Recepción · {est.name}</h1></div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Link className="btn linea chico" href="/business/limpieza">Limpieza del día</Link>
          <Link className="btn chico" href="/business/reservas/nueva">+ Cargar reserva</Link>
        </div>
      </header>
      <AvisosCelular clave={clavePublicaPush()} />
      <div className="hoy">
        <ListaDia moneda={est.moneda} titulo="Entran hoy" filas={dia.entranHoy} vacio="Hoy no entra nadie." alojamiento={est.name} accion="llego" />
        <ListaDia moneda={est.moneda} titulo="Salen hoy" filas={dia.salenHoy} vacio="Hoy no sale nadie." alojamiento={est.name} accion="se-fue" />
        <ListaDia moneda={est.moneda} titulo="Solicitudes por responder" filas={dia.pendientes} vacio="No hay solicitudes pendientes." alojamiento={est.name} enlace={['/business/reservas?ver=pendientes', 'Responder solicitudes']} />
      </div>
      <ListaDia moneda={est.moneda} titulo="Están alojados ahora" filas={dia.enCasa} vacio="No hay nadie más alojado, sin contar quienes entran o salen hoy." alojamiento={est.name} />
      <ListaDia moneda={est.moneda} titulo="Llegan mañana" filas={dia.manana} vacio="Mañana no llega nadie." alojamiento={est.name} accion="saldo" enlace={['/business/calendario', 'Ver el calendario']} />
    </>
  )
}
