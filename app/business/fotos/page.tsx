import Formulario from '@/components/Formulario'
import Bloqueado from '@/components/Bloqueado'
import SubirFotos from '@/components/SubirFotos'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, planQueIncluye } from '@/lib/datos'
import { urlFoto } from '@/lib/fotos'
import { borrarFoto, fotoDePortada, registrarFoto } from '../acciones'

export default async function Fotos({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const [{ sb, est, plan, tiene }, { desde }] = await Promise.all([contextoNegocio(), searchParams])
  if (!est) return null
  if (!tiene('fotos')) {
    const p = planQueIncluye(await getPlanes(sb), 'fotos')
    return (<><header><h1>Fotos</h1></header><Bloqueado funcion="Subir fotos" plan={p?.name} detalle="Mostrá tu alojamiento con fotos reales: habitaciones, vista, desayuno, pileta. Una ficha con fotos recibe muchas más consultas." /></>)
  }
  const { data } = await sb.from('establishment_photos').select('id, path').eq('establishment_id', est.id).order('sort').order('created_at')
  const fotos = data ?? []
  const max = plan?.max_photos ?? null
  const cupo = max == null ? null : Math.max(max - fotos.length, 0)

  return (
    <>
      <header><div><h1>Fotos</h1><p style={{ margin: '.4em 0 0' }}>{max == null ? `${fotos.length} fotos · sin límite en tu plan` : `${fotos.length} de ${max} fotos de tu plan`}. La primera es la portada en el buscador.</p></div></header>
      {desde === 'ia' && <p className="aviso ok" role="status">¡Listo, tu ficha quedó guardada! Ahora subí fotos reales de tu alojamiento: son lo que más mira un huésped. Elegí como portada la que mejor lo muestre.</p>}
      <section className="tarjeta">
        {cupo === 0 ? <p className="aviso info" style={{ margin: 0 }}>Llegaste al máximo de fotos de tu plan. Borrá alguna o pasate a un plan con más fotos.</p>
          : <SubirFotos est={est.id} cupo={cupo} registrar={registrarFoto} />}
      </section>
      {fotos.length === 0 ? <div className="vacio"><p>Todavía no subiste fotos.</p></div> : (
        <div className="galeria">
          {fotos.map((f, i) => (
            <figure key={f.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urlFoto(f.path)} alt={`Foto ${i + 1} de ${est.name}`} loading="lazy" width={320} height={240} />
              <figcaption className="acciones">
                {i === 0 ? <span className="sello">Portada</span> : (
                  <Formulario accion={fotoDePortada} boton="Usar de portada" claseBoton="chico linea" className="rapido"><input type="hidden" name="id" value={f.id} /></Formulario>
                )}
                <Formulario accion={borrarFoto} boton="Borrar" claseBoton="chico linea" className="rapido" confirmar="¿Borrar esta foto?"><input type="hidden" name="id" value={f.id} /></Formulario>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </>
  )
}
