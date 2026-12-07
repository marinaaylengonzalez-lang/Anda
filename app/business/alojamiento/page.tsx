import MapaUbicacion from '@/components/MapaUbicacion'
import Link from 'next/link'
import { CANCELACION } from '@/lib/idioma-textos'
import Formulario from '@/components/Formulario'
import { contextoNegocio } from '@/lib/negocio'
import { getPlanes, getProvincias, getTipos, planQueIncluye } from '@/lib/datos'
import { guardarAlojamiento, cambiarPublicacion, guardarEmpresa, sumarAlojamiento } from '../acciones'

const SERVICIOS = ['Wi-Fi', 'Desayuno', 'Piscina', 'Estacionamiento', 'Aire acondicionado', 'Calefacción', 'Admite mascotas', 'Accesible', 'Cocina', 'Parrilla', 'Ropa de cama', 'Toallas', 'TV', 'Lavarropas', 'Recepción 24 h', 'Traslados', 'Vista al lago', 'Vista a la montaña', 'Cerca de la playa', 'Jardín']

export default async function MiAlojamiento() {
  const { sb, est, plan, tiene, establecimientos } = await contextoNegocio()
  if (!est) return null
  const [{ data: e }, { data: org }, provincias, tipos, planes] = await Promise.all([
    sb.from('establishments').select('*').eq('id', est.id).single(),
    sb.from('organizations').select('legal_name, cuit').eq('id', est.org_id).single(),
    getProvincias(sb), getTipos(sb), getPlanes(sb),
  ])
  const conWa = planQueIncluye(planes, 'whatsapp')
  const puedeSumar = (plan?.max_establishments ?? 1) > establecimientos.filter((x) => x.org_id === est.org_id).length
  const servicios = [...new Set([...SERVICIOS, ...(e?.amenities ?? [])])]

  return (
    <>
      <header>
        <div><h1>Mi alojamiento</h1><p style={{ margin: '.4em 0 0' }}>Estado: <strong>{est.status === 'publicado' ? 'Publicado' : est.status === 'suspendido' ? 'Suspendido por RentalMundo' : 'Borrador (no se muestra)'}</strong>{est.status === 'publicado' && <> · <Link href={`/alojamiento/${est.slug}`} target="_blank">Ver ficha pública</Link></>}</p></div>
        {est.status !== 'suspendido' && (
          <Formulario accion={cambiarPublicacion} boton={est.status === 'publicado' ? 'Dejar de mostrar' : 'Publicar en RentalMundo'} claseBoton={est.status === 'publicado' ? 'linea' : 'ambar'} className="">
            <input type="hidden" name="estado" value={est.status === 'publicado' ? 'borrador' : 'publicado'} />
          </Formulario>
        )}
      </header>

      {!tiene('whatsapp') && <p className="aviso info">Con tu plan actual la ficha muestra tus datos básicos. El botón de WhatsApp, teléfono, email y web se muestran desde el plan {conWa?.name ?? 'Conectá'}. Ya los podés cargar. <Link href="/business/plan">Ver planes</Link></p>}

      <Formulario accion={guardarAlojamiento} boton="Guardar cambios" className="form tarjeta">
        <h2 className="subtitulo" style={{ fontSize: 22 }}>Datos principales</h2>
        <label>Nombre<input name="name" required minLength={2} maxLength={120} defaultValue={e?.name} /></label>
        <div className="fila">
          <label>Tipo<select name="type_code" defaultValue={e?.type_code ?? ''}><option value="">Elegí</option>{tipos.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</select></label>
          <label>Provincia<select name="province_id" defaultValue={e?.province_id ?? ''}><option value="">Elegí</option>{provincias.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label>Ciudad o localidad<input name="city" maxLength={80} defaultValue={e?.city ?? ''} /></label>
        </div>
        <div className="fila">
          <label>Dirección<input name="address" maxLength={160} defaultValue={e?.address ?? ''} /></label>
          <label>Código postal<input name="postal_code" maxLength={8} pattern="[A-Za-z0-9]{4,8}" defaultValue={e?.postal_code ?? ''} /></label>
        </div>
        <MapaUbicacion lat={e?.lat ?? null} lng={e?.lng ?? null} />
        <label>Descripción<textarea name="description" maxLength={5000} defaultValue={e?.description ?? ''} /><span className="ayuda">Contá qué hace especial a tu alojamiento. Mínimo 40 caracteres para publicar.</span></label>
        <label>Foto de portada (enlace)<input name="cover_url" type="url" maxLength={500} defaultValue={e?.cover_url ?? ''} placeholder="https://…" /><span className="ayuda">Opcional: enlace directo a una imagen, no a tu página web. Si tu plan incluye fotos, mejor subilas desde la sección Fotos: la primera queda de portada.</span></label>

        <h2 className="subtitulo" style={{ fontSize: 22, marginTop: 8 }}>Servicios</h2>
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))', gap: 8 }}>
          <legend className="sr">Servicios del alojamiento</legend>
          {servicios.map((s) => <label key={s} className="check"><input type="checkbox" name="amenities" value={s} defaultChecked={e?.amenities?.includes(s)} /> {s}</label>)}
        </fieldset>

        <h2 className="subtitulo" style={{ fontSize: 22, marginTop: 8 }}>Horarios y políticas</h2>
        <div className="fila">
          <label>Entrada desde<input name="check_in_time" type="time" defaultValue={e?.check_in_time?.slice(0, 5) ?? ''} /></label>
          <label>Salida hasta<input name="check_out_time" type="time" defaultValue={e?.check_out_time?.slice(0, 5) ?? ''} /></label>
          <label>Niños sin cargo hasta los<input name="kids_free_under" type="number" min={1} max={17} defaultValue={e?.kids_free_under ?? ''} placeholder="Ej.: 6" /><span className="ayuda">Años (menores de esa edad no pagan). Vacío: pagan como adultos.</span></label>
        </div>
        <h2 className="subtitulo" style={{ fontSize: 22, marginTop: 8 }}>Impuestos y cargos</h2>
        <div className="fila">
          <label>Tus precios<select name="vat_mode" defaultValue={e?.vat_mode ?? 'incluido'}>
            <option value="incluido">Incluyen IVA</option>
            <option value="mas_iva">No incluyen IVA (se suma 21 %)</option>
            <option value="no_aplica">Sin IVA (monotributo o exento)</option>
          </select><span className="ayuda">El viajero ve el desglose antes de reservar y queda guardado en cada reserva para tu factura.</span></label>
          <label>Limpieza por estadía (ARS)<input name="cleaning_fee_ars" type="number" min={0} step={100} defaultValue={e?.cleaning_fee_ars ?? 0} /><span className="ayuda">Se suma una vez por reserva. 0 si no cobrás.</span></label>
        </div>
        <label className="check"><input type="checkbox" name="foreign_vat_refund" value="si" defaultChecked={e?.foreign_vat_refund} /> Bonifico el IVA de alojamiento a turistas extranjeros (soy responsable inscripto y aplico el régimen de reintegro cuando pagan con tarjeta o cuenta del exterior)</label>
        <label>Política de cancelación<select name="cancel_policy" defaultValue={e?.cancel_policy ?? ''}>
          <option value="">Sin elegir (solo el texto de abajo)</option>
          {(Object.keys(CANCELACION) as (keyof typeof CANCELACION)[]).map((k) => <option key={k} value={k}>{CANCELACION[k].nombre.es}: {CANCELACION[k].es}</option>)}
        </select><span className="ayuda">Se muestra junto al calendario y al precio, traducida al idioma del viajero. Es lo que más miran antes de reservar.</span></label>
        <label>Otras políticas (seña, mascotas, horarios de silencio)<textarea name="policies" maxLength={4000} defaultValue={e?.policies ?? ''} /></label>

        <h2 className="subtitulo" style={{ fontSize: 22, marginTop: 8 }}>Contacto</h2>
        <div className="fila">
          <label>WhatsApp<input name="whatsapp" type="tel" maxLength={25} defaultValue={e?.whatsapp ?? ''} placeholder="5493757123456" /><span className="ayuda">Con código de país (54), 9 y código de área, sin espacios.</span></label>
          <label>Teléfono<input name="phone" type="tel" maxLength={25} defaultValue={e?.phone ?? ''} /></label>
        </div>
        <div className="fila">
          <label>Email<input name="email" type="email" maxLength={160} defaultValue={e?.email ?? ''} /></label>
          <label>Sitio web<input name="website" type="url" maxLength={200} defaultValue={e?.website ?? ''} placeholder="https://" /></label>
        </div>
      </Formulario>

      <details className="caja">
        <summary>Datos fiscales (opcional)</summary>
        <div>
          <Formulario accion={guardarEmpresa} boton="Guardar datos fiscales">
            <div className="fila">
              <label>Razón social<input name="legal_name" maxLength={160} defaultValue={org?.legal_name ?? ''} /></label>
              <label>CUIT<input name="cuit" inputMode="numeric" maxLength={13} defaultValue={org?.cuit ?? ''} placeholder="20123456789" /></label>
            </div>
          </Formulario>
        </div>
      </details>

      {puedeSumar && (
        <details className="caja">
          <summary>Sumar otro alojamiento a tu cuenta</summary>
          <div>
            <Formulario accion={sumarAlojamiento} boton="Sumar alojamiento">
              <label>Nombre<input name="nombre" required minLength={2} maxLength={120} /></label>
              <div className="fila">
                <label>Tipo<select name="tipo" defaultValue=""><option value="">Elegí</option>{tipos.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</select></label>
                <label>Provincia<select name="provincia" defaultValue=""><option value="">Elegí</option>{provincias.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                <label>Ciudad<input name="ciudad" maxLength={80} /></label>
              </div>
            </Formulario>
          </div>
        </details>
      )}
    </>
  )
}
