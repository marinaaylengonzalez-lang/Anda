import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Formulario from '@/components/Formulario'
import { Paisaje } from '@/components/Dibujos'
import { supabaseServidor } from '@/lib/supabase'
import { ars, enlaceWhatsApp, esFecha, estrellas, fecha, fechaLarga, hoyAR, sumarDias } from '@/lib/formato'
import { urlFoto } from '@/lib/fotos'
import { textoPrecio, type ModoPrecio } from '@/lib/reservas'
import { solicitarReserva } from './acciones'

type Habitacion = { id: string; name: string; capacity: number; beds: string | null; description: string | null; price: number | null; modo: ModoPrecio; incluidas: number; extra: number | null
  size: number | null; amenities: string[]; min_noches: number; unidades: number }
type Ficha = {
  slug: string; name: string; description: string | null; city: string | null; address: string | null; province: string | null
  type_name: string | null; cover_url: string | null; amenities: string[]; policies: string | null
  check_in_time: string | null; check_out_time: string | null; lat: number | null; lng: number | null
  whatsapp: string | null; phone: string | null; email: string | null; website: string | null
  reserva_online: boolean; rooms: Habitacion[]
  informativo: boolean; source_url: string | null; ninos_gratis_hasta: number | null; photos: string[]; puntaje: number | null; opiniones: number
  reviews: { author: string; rating: number; comment: string | null; response: string | null; date: string }[]
  descuento_socio: number; planes: Plan[]; promos: Promo[]
}
type Plan = { id: string; name: string; ajuste: number; desayuno: boolean; reembolsable: boolean; cancelacion_dias: number | null; min_noches: number }
type Promo = { name: string; tipo: 'estadia_larga' | 'anticipada' | 'ultimo_minuto' | 'oferta'; pct: number; param: number | null; desde: string | null; hasta: string | null }

function textoPlan(p: Plan) {
  const aj = Number(p.ajuste)
  const partes = [p.name, aj < 0 ? `${aj}%` : aj > 0 ? `+${aj}%` : null, p.desayuno ? 'con desayuno' : null,
    !p.reembolsable ? 'no reembolsable' : p.cancelacion_dias != null ? `cancelación gratis hasta ${p.cancelacion_dias} días antes` : null,
    p.min_noches > 1 ? `mínimo ${p.min_noches} noches` : null]
  return partes.filter(Boolean).join(' · ')
}
function textoPromo(p: Promo) {
  const pct = `${Number(p.pct)}% menos`
  const cuando = p.tipo === 'estadia_larga' ? `quedándote ${p.param} noches o más` : p.tipo === 'anticipada' ? `reservando con ${p.param} días o más de anticipación`
    : p.tipo === 'ultimo_minuto' ? `entrando dentro de los próximos ${p.param} días` : 'en las fechas de la oferta'
  return `${pct} ${cuando}${p.hasta ? ` (hasta el ${fecha(p.hasta)})` : ''}. Se aplica solo.`
}
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }

async function cargar(slug: string) {
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) return null
  const sb = await supabaseServidor()
  const { data } = await sb.rpc('ficha_publica', { p_slug: slug })
  return { sb, ficha: data as Ficha | null }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const r = await cargar(slug)
  if (!r?.ficha) return { title: 'Alojamiento no encontrado' }
  const f = r.ficha
  const lugar = [f.city, f.province].filter(Boolean).join(', ')
  return {
    title: `${f.name}${lugar ? ` · ${lugar}` : ''}`,
    description: (f.description ?? `${f.type_name ?? 'Alojamiento'} en ${lugar}. Reservá directo, sin comisiones.`).slice(0, 160),
    alternates: { canonical: `/alojamiento/${f.slug}` },
    openGraph: { title: f.name, images: f.photos?.[0] ? [urlFoto(f.photos[0])] : f.cover_url ? [f.cover_url] : undefined },
    robots: f.informativo ? { index: false } : undefined,
  }
}

export default async function FichaAlojamiento({ params, searchParams }: Props) {
  const { slug } = await params
  const sp = await searchParams
  const r = await cargar(slug)
  if (!r?.ficha) notFound()
  const f = r.ficha
  const { data: auth } = await r.sb.auth.getUser()
  const hoy = hoyAR()
  const entrada = esFecha(sp.entrada) && sp.entrada >= hoy ? sp.entrada : ''
  const salida = esFecha(sp.salida) && entrada && sp.salida > entrada ? sp.salida : ''
  const huespedes = Math.min(Math.max(Number(sp.huespedes) || 2, 1), 30)
  const lugar = [f.city, f.province].filter(Boolean).join(', ')

  const mensaje = `Hola, vi ${f.name} en ANDÁ y quería consultar disponibilidad` +
    (entrada && salida ? ` del ${fechaLarga(entrada)} al ${fechaLarga(salida)}` : '') + ` para ${huespedes} ${huespedes === 1 ? 'persona' : 'personas'}.`
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || ''
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'LodgingBusiness', name: f.name, description: f.description ?? undefined,
    url: `${sitio}/alojamiento/${f.slug}`, image: f.photos[0] ? urlFoto(f.photos[0]) : f.cover_url ?? undefined,
    address: { '@type': 'PostalAddress', streetAddress: f.address ?? undefined, addressLocality: f.city ?? undefined, addressRegion: f.province ?? undefined, addressCountry: 'AR' },
    geo: f.lat && f.lng ? { '@type': 'GeoCoordinates', latitude: f.lat, longitude: f.lng } : undefined,
    aggregateRating: f.opiniones > 0 && f.puntaje ? { '@type': 'AggregateRating', ratingValue: f.puntaje, reviewCount: f.opiniones, bestRating: 5 } : undefined,
    telephone: f.phone ?? undefined, amenityFeature: f.amenities.map((a) => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })),
  }

  return (
    <>
      <Encabezado />
      <main className="banda" style={{ paddingTop: 24 }}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
        <article className="ancho" style={{ display: 'grid', gap: 28 }}>
          <nav className="chica" aria-label="Ruta"><Link href="/alojamientos">Alojamientos</Link>{f.province && <> · {f.province}</>}{f.city && <> · {f.city}</>}</nav>
          <header className="dos">
            <div>
              <p className="chica" style={{ margin: 0 }}>{f.type_name}</p>
              <h1 className="titulo">{f.name}</h1>
              <p style={{ margin: '.5em 0 0' }}>{[f.address, lugar].filter(Boolean).join(' · ')}</p>
              {f.opiniones > 0 && f.puntaje != null && <p style={{ margin: '.5em 0 0' }}><span className="estrellas" aria-hidden="true">{estrellas(f.puntaje)}</span> <strong>{Number(f.puntaje).toLocaleString('es-AR')}</strong> de 5 · <a href="#opiniones">{f.opiniones} {f.opiniones === 1 ? 'opinión' : 'opiniones'}</a></p>}
              {f.informativo && <p className="sello" style={{ marginTop: 12 }}>Perfil informativo · Administrado por ANDÁ</p>}
            </div>
            {f.photos[0]
              ? <img src={urlFoto(f.photos[0])} alt={`Foto de ${f.name}`} style={{ width: '100%', borderRadius: 'var(--radio)', aspectRatio: '16/10', objectFit: 'cover' }} />
              : f.cover_url
              ? <img src={f.cover_url} alt={`Foto de ${f.name}`} style={{ width: '100%', borderRadius: 'var(--radio)', aspectRatio: '16/10', objectFit: 'cover' }} />
              : <Paisaje semilla={f.slug} className="foto" />}
          </header>

          {f.photos.length > 1 && (
            <div className="fotos-ficha">{f.photos.slice(1).map((p, i) => <img key={p} src={urlFoto(p)} alt={`Foto ${i + 2} de ${f.name}`} loading="lazy" width={440} height={330} />)}</div>
          )}

          {f.informativo && (
            <section className="tarjeta" style={{ background: 'var(--gris)', display: 'grid', gap: 10 }} aria-labelledby="t-reclamo">
              <h2 id="t-reclamo" className="subtitulo" style={{ fontSize: 20 }}>¿Sos propietario o administrador de {f.name}?</h2>
              <p style={{ margin: 0 }}>Este perfil lo armó ANDÁ con datos públicos para que los viajeros lo encuentren. Reclamalo gratis y sumá tus fotos, habitaciones, precios y tu WhatsApp. Sin comisiones por reserva.</p>
              <div><Link className="btn ambar" href={`/reclamar/${f.slug}`}>Reclamar este alojamiento</Link></div>
              {f.source_url && <p className="chica" style={{ margin: 0 }}>Más información: <a href={f.source_url} target="_blank" rel="noopener noreferrer nofollow">sitio externo</a></p>}
            </section>
          )}

          <div className="dos">
            <section style={{ display: 'grid', gap: 20 }}>
              {f.description && <div><h2 className="subtitulo">Sobre el alojamiento</h2><p style={{ whiteSpace: 'pre-line' }}>{f.description}</p></div>}
              {f.amenities.length > 0 && <div><h2 className="subtitulo">Servicios</h2><ul className="sellos" style={{ listStyle: 'none', padding: 0 }}>{f.amenities.map((a) => <li key={a} className="sello dir">{a}</li>)}</ul></div>}
              {(f.check_in_time || f.check_out_time) && <p><strong>Horarios:</strong> {f.check_in_time && `entrada desde las ${f.check_in_time.slice(0, 5)}`}{f.check_in_time && f.check_out_time && ' · '}{f.check_out_time && `salida hasta las ${f.check_out_time.slice(0, 5)}`}</p>}
              {f.policies && <div><h2 className="subtitulo">Políticas</h2><p style={{ whiteSpace: 'pre-line' }}>{f.policies}</p></div>}
              {f.rooms.length > 0 && (
                <div><h2 className="subtitulo">Habitaciones</h2>
                  <div className="tabla" style={{ marginTop: 12 }}><table>
                    <thead><tr><th>Habitación</th><th>Capacidad</th><th className="num">Por noche</th></tr></thead>
                    <tbody>{f.rooms.map((h) => (
                      <tr key={h.id}><td><strong>{h.name}</strong>
                        {[h.beds, h.size ? `${h.size} m²` : null, h.min_noches > 1 ? `mínimo ${h.min_noches} noches` : null].some(Boolean) && <><br /><span className="chica">{[h.beds, h.size ? `${h.size} m²` : null, h.min_noches > 1 ? `mínimo ${h.min_noches} noches` : null].filter(Boolean).join(' · ')}</span></>}
                        {h.amenities?.length > 0 && <><br /><span className="chica">{h.amenities.join(' · ')}</span></>}
                      </td><td>{h.capacity} {h.capacity === 1 ? 'persona' : 'personas'}</td><td className="num">{textoPrecio(h, ars)}</td></tr>
                    ))}</tbody>
                  </table></div>
                </div>
              )}
              <div id="opiniones">
                <h2 className="subtitulo">Opiniones de huéspedes</h2>
                {f.reviews.length === 0 ? <p className="chica">Todavía no hay opiniones. Solo pueden opinar quienes se alojaron con una reserva por ANDÁ.</p> : f.reviews.map((o, i) => (
                  <div key={i} className="opinion">
                    <p style={{ margin: 0 }}><span className="estrellas" aria-label={`${o.rating} de 5 estrellas`}>{estrellas(o.rating)}</span> <b>{o.author}</b> · <span className="chica">{fecha(o.date)}</span></p>
                    {o.comment && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{o.comment}</p>}
                    {o.response && <p className="respuesta"><b>Respuesta del alojamiento:</b> {o.response}</p>}
                  </div>
                ))}
              </div>
              {f.lat && f.lng && <p><a href={`https://www.google.com/maps/search/?api=1&query=${f.lat},${f.lng}`} target="_blank" rel="noopener noreferrer">Ver ubicación en el mapa</a></p>}
            </section>

            <aside style={{ display: 'grid', gap: 16, position: 'sticky', top: 90 }}>
              <div className="tarjeta" style={{ display: 'grid', gap: 12 }}>
                <h2 className="subtitulo">Contactá directo</h2>
                {f.whatsapp ? (
                  <a className="btn" style={{ background: '#25D366', color: '#0B3B1F' }} href={enlaceWhatsApp(f.whatsapp, mensaje)} target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a>
                ) : <p className="aviso info">{f.informativo ? 'Este es un perfil informativo: el alojamiento todavía no se sumó a ANDÁ.' : 'Este alojamiento todavía no tiene contacto directo en ANDÁ.'}</p>}
                {f.phone && <p style={{ margin: 0 }}>Teléfono: <a href={`tel:${f.phone.replace(/[^0-9+]/g, '')}`}>{f.phone}</a></p>}
                {f.email && <p style={{ margin: 0 }}>Email: <a href={`mailto:${f.email}`}>{f.email}</a></p>}
                {f.website && <p style={{ margin: 0 }}><a href={f.website} target="_blank" rel="noopener noreferrer nofollow">Sitio web del alojamiento</a></p>}
                <p className="chica" style={{ margin: 0 }}>ANDÁ no cobra comisión: lo que pagás va completo al alojamiento.</p>
              </div>

              {f.reserva_online && f.rooms.length > 0 && (
                <div className="tarjeta" id="reservar">
                  <h2 className="subtitulo" style={{ marginBottom: 12 }}>Pedí tu reserva</h2>
                  {f.descuento_socio > 0 && (auth.user
                    ? <p className="aviso ok" style={{ marginTop: 0 }}>Tenés <b>{Number(f.descuento_socio)}% de descuento ANDÁ</b> por reservar con tu cuenta. Se aplica solo.</p>
                    : <p className="aviso info" style={{ marginTop: 0 }}><b>{Number(f.descuento_socio)}% menos con tu cuenta ANDÁ.</b> <Link href={`/login?volver=${encodeURIComponent(`/alojamiento/${f.slug}#reservar`)}`}>Ingresá</Link> o <Link href={`/registro?volver=${encodeURIComponent(`/alojamiento/${f.slug}#reservar`)}`}>creá tu cuenta gratis</Link> antes de enviar. También podés reservar sin cuenta.</p>)}
                  <Formulario accion={solicitarReserva} boton="Enviar solicitud de reserva">
                    <input type="hidden" name="slug" value={f.slug} />
                    <label>Habitación<select name="habitacion" required defaultValue="">
                      <option value="" disabled>Elegí una</option>
                      {f.rooms.map((h) => <option key={h.id} value={h.id}>{h.name} · hasta {h.capacity}{h.price != null ? ` · ${textoPrecio(h, ars)}` : ''}</option>)}
                    </select></label>
                    {f.planes.length > 0 && (
                      <label>Tarifa<select name="plan" defaultValue="">
                        <option value="">Estándar · según las políticas del alojamiento</option>
                        {f.planes.map((p) => <option key={p.id} value={p.id}>{textoPlan(p)}</option>)}
                      </select><span className="ayuda">Algunas tarifas valen solo para ciertas habitaciones o piden más noches: si no corresponde, te avisamos al enviar.</span></label>
                    )}
                    <div className="fila">
                      <label>Entrada<input type="date" name="entrada" required min={hoy} defaultValue={entrada} /></label>
                      <label>Salida<input type="date" name="salida" required min={sumarDias(hoy, 1)} defaultValue={salida} /></label>
                    </div>
                    <div className="fila">
                      <label>Adultos<input type="number" name="adultos" required min={1} max={30} defaultValue={huespedes} /></label>
                      <label>{f.ninos_gratis_hasta ? `Niños menores de ${f.ninos_gratis_hasta} (no pagan)` : 'Niños'}<input type="number" name="ninos" min={0} max={30} defaultValue={0} /></label>
                    </div>
                    <label>Nombre y apellido<input name="nombre" required minLength={2} maxLength={120} autoComplete="name" /></label>
                    {!auth.user && <label>Email<input name="email" type="email" required maxLength={160} autoComplete="email" /><span className="ayuda">Para mandarte el código y que sigas tu reserva.</span></label>}
                    <label>Teléfono o WhatsApp<input name="telefono" type="tel" required={!auth.user} maxLength={25} autoComplete="tel" pattern="[0-9+ ()\-]{8,25}" placeholder="Ej.: 3757 123456" /></label>
                    <label>Comentarios para el alojamiento<textarea name="notas" maxLength={1000} /></label>
                    <label className="check"><input type="checkbox" name="acepto" value="si" required /> Acepto las políticas del alojamiento. La reserva queda firme cuando el alojamiento la confirma.</label>
                  </Formulario>
                  {f.promos.length > 0 && <ul className="chica" style={{ margin: '12px 0 0', paddingLeft: 18 }}>{f.promos.map((p) => <li key={p.name}><b>{p.name}:</b> {textoPromo(p)}</li>)}</ul>}
                  {!auth.user && <p className="chica" style={{ margin: '12px 0 0' }}>Con tu cuenta ANDÁ seguís todas tus reservas en un lugar, dejás opiniones y accedés a descuentos exclusivos. <Link href="/registro">Crear cuenta</Link></p>}
                </div>
              )}
            </aside>
          </div>
        </article>
      </main>
      <Pie />
    </>
  )
}
