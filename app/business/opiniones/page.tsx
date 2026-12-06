import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { estrellas, fecha } from '@/lib/formato'
import { responderOpinion } from '../acciones'

export default async function Opiniones() {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  const { data } = await sb.from('reviews').select('id, author_name, rating, comment, response, created_at').eq('establishment_id', est.id).order('created_at', { ascending: false }).limit(100)
  const lista = data ?? []
  const promedio = lista.length ? lista.reduce((t, o) => t + o.rating, 0) / lista.length : null
  const puede = tiene('responder_resenas')
  const p = puede ? null : planQueIncluye(await getPlanes(sb), 'responder_resenas')

  return (
    <>
      <header><div><h1>Opiniones</h1><p style={{ margin: '.4em 0 0' }}>Solo opinan huéspedes con una reserva por RentalMundo, después de su estadía.</p></div></header>
      <div className="kpis">
        <div className="kpi"><span>Puntaje promedio</span><strong>{promedio ? promedio.toLocaleString('es-AR', { maximumFractionDigits: 1 }) : '—'}</strong></div>
        <div className="kpi"><span>Opiniones</span><strong>{lista.length}</strong></div>
        <div className="kpi"><span>Sin responder</span><strong>{lista.filter((o) => !o.response).length}</strong></div>
      </div>
      {!puede && <Bloqueado funcion="Responder opiniones" plan={p?.name} detalle="Tu respuesta queda publicada debajo de cada opinión, a la vista de los próximos viajeros. Agradecé, aclarás o contás qué mejoraste." />}
      {lista.length === 0 ? <div className="vacio"><p>Todavía no tenés opiniones. Llegan cuando un huésped termina su estadía.</p></div> : (
        <section className="tarjeta">
          {lista.map((o) => (
            <article key={o.id} className="opinion">
              <p style={{ margin: 0 }}><span className="estrellas" aria-label={`${o.rating} de 5 estrellas`}>{estrellas(o.rating)}</span> <b>{o.author_name}</b> · <span className="chica">{fecha(o.created_at.slice(0, 10))}</span></p>
              {o.comment && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{o.comment}</p>}
              {o.response && <p className="respuesta">Tu respuesta: {o.response}</p>}
              {puede && (
                <Formulario accion={responderOpinion} boton={o.response ? 'Cambiar respuesta' : 'Responder'} claseBoton="chico oscuro">
                  <input type="hidden" name="id" value={o.id} />
                  <label className="sr" htmlFor={`r-${o.id}`}>Respuesta a {o.author_name}</label>
                  <textarea id={`r-${o.id}`} name="texto" required minLength={2} maxLength={1500} defaultValue={o.response ?? ''} style={{ minHeight: 70 }} />
                </Formulario>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  )
}
