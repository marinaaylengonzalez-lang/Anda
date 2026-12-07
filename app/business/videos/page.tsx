import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import SubirVideo from '@/components/SubirVideo'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { urlVideo } from '@/lib/fotos'
import { borrarVideo, registrarVideo } from '../acciones'

export default async function Videos() {
  const { sb, est, plan, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('videos')) {
    const p = planQueIncluye(await getPlanes(sb), 'videos')
    return (<><header><h1>Videos</h1></header><Bloqueado funcion="Videos tipo reel" plan={p?.name} detalle="Mostrá tu alojamiento en movimiento: videos verticales como los de Instagram, que el viajero mira en tu ficha antes de reservar. Muy pocos alojamientos los tienen, y se nota." /></>)
  }
  const { data } = await sb.from('establishment_videos').select('id, path, caption').eq('establishment_id', est.id).order('sort').order('created_at')
  const videos = data ?? []
  const max = plan?.max_videos ?? 0
  const cupo = Math.max(max - videos.length, 0)

  return (
    <>
      <header><div><h1>Videos</h1><p style={{ margin: '.4em 0 0' }}>{videos.length} de {max} videos de tu plan. Se muestran en tu ficha como reels, en este orden.</p></div></header>
      <section className="tarjeta">
        {cupo === 0 ? <p className="aviso info" style={{ margin: 0 }}>Llegaste al máximo de videos de tu plan. Borrá alguno para subir otro.</p>
          : <SubirVideo est={est.id} registrar={registrarVideo} />}
      </section>
      {videos.length === 0 ? <div className="vacio"><p>Todavía no subiste videos. Un video de 30 segundos de la pileta o la vista vale más que diez fotos.</p></div> : (
        <div className="reels">
          {videos.map((v) => (
            <figure key={v.id}>
              <video src={urlVideo(v.path)} controls playsInline preload="metadata" aria-label={v.caption ?? `Video de ${est.name}`} />
              <figcaption>
                {v.caption && <span>{v.caption}</span>}
                <Formulario accion={borrarVideo} boton="Borrar" claseBoton="chico linea" className="rapido" confirmar="¿Borrar este video?"><input type="hidden" name="id" value={v.id} /></Formulario>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </>
  )
}
