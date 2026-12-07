import Formulario from '@/components/Formulario'
import { contextoNegocio } from '@/lib/negocio'
import { fecha } from '@/lib/formato'
import { MOTIVOS_DENUNCIA } from '@/lib/denuncias'
import { responderDenuncia } from '../acciones'

const ESTADO: Record<string, string> = { abierta: 'En revisión', resuelta: 'Resuelta', confirmada: 'Confirmada', descartada: 'Descartada' }

export default async function Denuncias() {
  const { sb, est } = await contextoNegocio()
  if (!est) return null
  const { data } = await sb.from('denuncias').select('id, created_at, motivo, detalle, descargo, estado, reservation_code').eq('establishment_id', est.id).order('created_at', { ascending: false }).limit(50)
  const lista = data ?? []
  return (
    <>
      <header><div><h1>Denuncias</h1><p style={{ margin: '.4em 0 0' }}>Lo que nos reportan los viajeros sobre tu alojamiento. Respondé siempre con tu versión.</p></div></header>
      {est.status === 'suspendido' && <p className="aviso error" role="alert">Tu alojamiento está suspendido y no aparece en el buscador. Escribinos para revisar tu caso.</p>}
      <p className="aviso info">Revisamos cada denuncia con las dos versiones. Si se arregla con el viajero, pedile que la marque como resuelta desde su cuenta. Las denuncias graves o que quedan sin resolver pueden suspender la publicación.</p>
      {lista.length === 0 ? <div className="vacio"><p>No tenés denuncias. ¡Seguí así!</p></div> : lista.map((d) => (
        <section key={d.id} className="tarjeta" style={{ display: 'grid', gap: 8 }}>
          <p style={{ margin: 0 }}><strong>{MOTIVOS_DENUNCIA[d.motivo] ?? d.motivo}</strong> · {fecha(d.created_at.slice(0, 10))}{d.reservation_code ? ` · reserva ${d.reservation_code}` : ''} · {ESTADO[d.estado]}</p>
          <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{d.detalle}</p>
          {d.descargo && <p className="chica" style={{ margin: 0, whiteSpace: 'pre-line' }}>Tu respuesta: {d.descargo}</p>}
          {d.estado === 'abierta' && (
            <Formulario accion={responderDenuncia} boton={d.descargo ? 'Actualizar mi respuesta' : 'Enviar mi respuesta'}>
              <input type="hidden" name="id" value={d.id} />
              <label>Tu versión<textarea name="descargo" required minLength={10} maxLength={2000} defaultValue={d.descargo ?? ''} /></label>
            </Formulario>
          )}
        </section>
      ))}
    </>
  )
}
