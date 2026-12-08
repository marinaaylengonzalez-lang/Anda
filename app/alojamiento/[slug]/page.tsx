import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import Cotizacion from '@/components/Cotizacion'
import { notFound } from 'next/navigation'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Formulario from '@/components/Formulario'
import { Paisaje } from '@/components/Dibujos'
import { supabaseServidor } from '@/lib/supabase'
import { plata, esBot, esFecha, estrellas, fecha, fechaLarga, hoyAR, sumarDias } from '@/lib/formato'
import { urlFoto, urlVideo } from '@/lib/fotos'
import { textoPrecio, type ModoPrecio } from '@/lib/reservas'
import { refUsd, servicioEn, textos, tipoEn, traductor, type Idioma } from '@/lib/idioma'
import { getCambio } from '@/lib/datos'
import { alternarFavorito, cotizar, solicitarReserva } from './acciones'
import JsonLd from '@/components/JsonLd'
import Galeria from '@/components/Galeria'
import CalendarioLibre from '@/components/CalendarioLibre'
import { CANCELACION } from '@/lib/idioma-textos'
import { alternos, LOCALE, MARCA, OG_IMAGEN, resumen, SITIO } from '@/lib/seo'

type Habitacion = { id: string; name: string; capacity: number; beds: string | null; description: string | null; price: number | null; modo: ModoPrecio; incluidas: number; extra: number | null
  size: number | null; amenities: string[]; min_noches: number; unidades: number }
type Ficha = {
  id: string; slug: string; name: string; description: string | null; city: string | null; address: string | null; province: string | null
  type_name: string | null; cover_url: string | null; amenities: string[]; policies: string | null
  check_in_time: string | null; check_out_time: string | null; lat: number | null; lng: number | null
  whatsapp: string | null; phone: string | null; email: string | null; website: string | null
  reserva_online: boolean; rooms: Habitacion[]
  informativo: boolean; source_url: string | null; ninos_gratis_hasta: number | null; photos: string[]; cancelacion: keyof typeof CANCELACION | null; puntaje: number | null; opiniones: number
  reviews: { author: string; rating: number; comment: string | null; response: string | null; date: string }[]
  descuento_socio: number; planes: Plan[]; promos: Promo[]
  iva_modo: 'incluido' | 'mas_iva' | 'no_aplica'; limpieza: number | null; iva_extranjeros: boolean
}
type Plan = { id: string; name: string; ajuste: number; desayuno: boolean; reembolsable: boolean; cancelacion_dias: number | null; min_noches: number }
type Promo = { name: string; tipo: 'estadia_larga' | 'anticipada' | 'ultimo_minuto' | 'oferta'; pct: number; param: number | null; desde: string | null; hasta: string | null }

function textoPlan(p: Plan, l: Idioma) {
  const t = traductor(l)
  const aj = Number(p.ajuste)
  const partes = [p.name, aj < 0 ? `${aj}%` : aj > 0 ? `+${aj}%` : null, p.desayuno ? t({ es: 'con desayuno', en: 'breakfast included', pt: 'com café da manhã' }) : null,
    !p.reembolsable ? t({ es: 'no reembolsable', en: 'non-refundable', pt: 'não reembolsável' }) : p.cancelacion_dias != null ? `${t({ es: 'cancelación gratis hasta', en: 'free cancellation up to', pt: 'cancelamento grátis até' })} ${p.cancelacion_dias} ${t({ es: 'días antes', en: 'days before', pt: 'dias antes' })}` : null,
    p.min_noches > 1 ? `${t({ es: 'mínimo', en: 'minimum', pt: 'mínimo' })} ${p.min_noches} ${t({ es: 'noches', en: 'nights', pt: 'noites' })}` : null]
  return partes.filter(Boolean).join(' · ')
}
function textoPromo(p: Promo, l: Idioma) {
  const t = traductor(l)
  const pct = `${Number(p.pct)}% ${t({ es: 'menos', en: 'off', pt: 'a menos' })}`
  const cuando = p.tipo === 'estadia_larga' ? t({ es: `quedándote ${p.param} noches o más`, en: `staying ${p.param} nights or more`, pt: `ficando ${p.param} noites ou mais` })
    : p.tipo === 'anticipada' ? t({ es: `reservando con ${p.param} días o más de anticipación`, en: `booking ${p.param}+ days ahead`, pt: `reservando com ${p.param} dias ou mais de antecedência` })
    : p.tipo === 'ultimo_minuto' ? t({ es: `entrando dentro de los próximos ${p.param} días`, en: `checking in within the next ${p.param} days`, pt: `com entrada nos próximos ${p.param} dias` })
    : t({ es: 'en las fechas de la oferta', en: 'on the offer dates', pt: 'nas datas da oferta' })
  return `${pct} ${cuando}${p.hasta ? ` (${t({ es: 'hasta el', en: 'until', pt: 'até' })} ${fecha(p.hasta)})` : ''}. ${t({ es: 'Se aplica solo.', en: 'Applied automatically.', pt: 'Aplicado automaticamente.' })}`
}
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }

async function cargar(slug: string) {
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) return null
  const sb = await supabaseServidor()
  const [{ data }, { data: e }] = await Promise.all([
    sb.rpc('ficha_publica', { p_slug: slug }),
    sb.from('establishments').select('moneda').eq('slug', slug).maybeSingle(),
  ])
  // Moneda de los precios: pesos (Argentina) o reales (Brasil)
  const moneda = (e?.moneda as string | undefined) ?? 'ARS'
  return { sb, ficha: data as Ficha | null, moneda, pais: moneda === 'BRL' ? 'BR' : 'AR', ars: plata(moneda) }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const [r, { l, t }] = await Promise.all([cargar(slug), textos()])
  if (!r?.ficha) return { title: t({ es: 'Alojamiento no encontrado', en: 'Place not found', pt: 'Hospedagem não encontrada' }), robots: { index: false } }
  const f = r.ficha
  const { ars, moneda } = r
  const paisNombre = r.pais === 'BR' ? 'Brasil' : 'Argentina'
  const lugar = [f.city, f.province].filter(Boolean).join(', ')
  const desde = f.rooms.map((h) => h.price).filter((p): p is number => p != null).sort((a, b) => a - b)[0]
  // La descripción la escribe el alojamiento en castellano; en inglés y portugués armamos una propia con datos concretos
  const descripcion = l === 'es' && f.description
    ? resumen(f.description)
    : resumen(t({
        es: `${f.type_name ?? 'Alojamiento'} en ${lugar}.${desde ? ` Desde ${ars(desde)} por noche.` : ''} Reservá directo con el alojamiento, sin comisiones.`,
        en: `Place to stay in ${lugar}, ${r.pais === 'BR' ? 'Brazil' : 'Argentina'}.${desde ? ` From ${ars(desde)} (${moneda}) per night.` : ''} Book directly with the host, no booking fees.`,
        pt: `Hospedagem em ${lugar}, ${paisNombre}.${desde ? ` A partir de ${ars(desde)} (${moneda}) por noite.` : ''} Reserve direto com a hospedagem, sem comissões.`,
      }))
  const imagen = f.photos?.[0] ? { url: urlFoto(f.photos[0]), alt: f.name } : f.cover_url ? { url: f.cover_url, alt: f.name } : OG_IMAGEN
  return {
    title: `${f.name}${lugar ? ` · ${lugar}` : ''}`,
    description: descripcion,
    alternates: alternos(`/alojamiento/${f.slug}`, l),
    openGraph: { title: f.name, description: descripcion, type: 'website', siteName: MARCA, locale: LOCALE[l], images: [imagen] },
    // Los perfiles informativos (sin reclamar) tienen poco contenido propio: no se indexan hasta que el dueño los complete
    robots: f.informativo ? { index: false, follow: true } : undefined,
  }
}

export default async function FichaAlojamiento({ params, searchParams }: Props) {
  const { slug } = await params
  const sp = await searchParams
  const r = await cargar(slug)
  if (!r?.ficha) notFound()
  const f = r.ficha
  const { ars, moneda } = r
  const [{ data: auth }, { l, t }, cambio] = await Promise.all([r.sb.auth.getUser(), textos(), getCambio(r.sb)])
  // Visita real (no robots ni precargas del navegador): suma en las estadísticas del alojamiento
  const h = await headers()
  if (!f.informativo && !esBot(h.get('user-agent')) && !h.get('next-router-prefetch') && h.get('sec-purpose') !== 'prefetch') {
    await r.sb.rpc('contar_evento', { p_slug: f.slug, p_tipo: 'vista' })
  }
  const usd = (n: number | null) => refUsd(l, n, cambio?.ars_per_usd, moneda)
  const hoy = hoyAR()
  // Días sin ninguna unidad libre en los próximos dos meses, para el calendario de la ficha
  const { data: fav } = auth.user && !f.informativo
    ? await r.sb.from('favorites').select('establishment_id').eq('user_id', auth.user.id).eq('establishment_id', f.id).maybeSingle()
    : { data: null }
  // Videos tipo reel: la base solo los devuelve si el plan del alojamiento los incluye
  const { data: videos } = f.informativo ? { data: [] } : await r.sb.from('establishment_videos').select('path, caption').eq('establishment_id', f.id).order('sort').order('created_at')
  // A quién se le paga la seña: el titular de la cuenta de Mercado Pago del alojamiento
  const { data: cobroData } = f.informativo ? { data: null } : await r.sb.rpc('cobro_mp_publico', { p_est: f.id })
  const cobro = cobroData as { titular: string; sena_pct: number } | null
  const textoCobro = cobro && t({ es: `Seña del ${cobro.sena_pct}% por Mercado Pago, directo a la cuenta de ${cobro.titular} (titular del alojamiento). RentalMundo no cobra ni retiene tu dinero.`, en: `${cobro.sena_pct}% deposit via Mercado Pago, paid straight to ${cobro.titular} (the property’s account holder). RentalMundo never collects or holds your money.`, pt: `Sinal de ${cobro.sena_pct}% pelo Mercado Pago, direto na conta de ${cobro.titular} (titular da hospedagem). O RentalMundo não cobra nem retém seu dinheiro.` })
  const { data: completos } = f.rooms.length > 0 ? await r.sb.rpc('dias_completos', { p_slug: f.slug, p_dias: 62 }) : { data: [] }
  const entrada = esFecha(sp.entrada) && sp.entrada >= hoy ? sp.entrada : ''
  const salida = esFecha(sp.salida) && entrada && sp.salida > entrada ? sp.salida : ''
  const huespedes = Math.min(Math.max(Number(sp.huespedes) || 2, 1), 30)
  const lugar = [f.city, f.province].filter(Boolean).join(', ')

  const mensaje = l === 'en'
    ? `Hi! I found ${f.name} on RentalMundo and would like to check availability` + (entrada && salida ? ` from ${entrada} to ${salida}` : '') + ` for ${huespedes} ${huespedes === 1 ? 'guest' : 'guests'}.`
    : l === 'pt'
    ? `Olá! Vi ${f.name} no RentalMundo e gostaria de consultar disponibilidade` + (entrada && salida ? ` de ${entrada} a ${salida}` : '') + ` para ${huespedes} ${huespedes === 1 ? 'pessoa' : 'pessoas'}.`
    : `Hola, vi ${f.name} en RentalMundo y quería consultar disponibilidad` + (entrada && salida ? ` del ${fechaLarga(entrada)} al ${fechaLarga(salida)}` : '') + ` para ${huespedes} ${huespedes === 1 ? 'persona' : 'personas'}.`
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || ''
  const url = `${SITIO}/alojamiento/${f.slug}`
  const precios = f.rooms.map((h) => h.price).filter((p): p is number => p != null)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LodgingBusiness', '@id': `${url}#alojamiento`, name: f.name, description: f.description ?? undefined, url,
        image: f.photos.length ? f.photos.slice(0, 8).map(urlFoto) : f.cover_url ?? undefined,
        address: { '@type': 'PostalAddress', streetAddress: f.address ?? undefined, addressLocality: f.city ?? undefined, addressRegion: f.province ?? undefined, addressCountry: r.pais },
        geo: f.lat && f.lng ? { '@type': 'GeoCoordinates', latitude: f.lat, longitude: f.lng } : undefined,
        telephone: f.phone ?? undefined,
        checkinTime: f.check_in_time?.slice(0, 5) ?? undefined, checkoutTime: f.check_out_time?.slice(0, 5) ?? undefined,
        priceRange: precios.length ? `${ars(Math.min(...precios))} – ${ars(Math.max(...precios))} por noche` : undefined,
        currenciesAccepted: 'ARS',
        amenityFeature: f.amenities.map((a) => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })),
        aggregateRating: f.opiniones > 0 && f.puntaje ? { '@type': 'AggregateRating', ratingValue: f.puntaje, reviewCount: f.opiniones, bestRating: 5, worstRating: 1 } : undefined,
        review: f.reviews.slice(0, 5).map((v) => ({ '@type': 'Review', author: { '@type': 'Person', name: v.author }, datePublished: v.date, reviewBody: v.comment ?? undefined, reviewRating: { '@type': 'Rating', ratingValue: v.rating, bestRating: 5 } })),
        containsPlace: f.rooms.map((h) => ({
          '@type': 'Accommodation', name: h.name, description: h.description ?? undefined,
          occupancy: { '@type': 'QuantitativeValue', maxValue: h.capacity },
          floorSize: h.size ? { '@type': 'QuantitativeValue', value: h.size, unitCode: 'MTK' } : undefined,
          amenityFeature: h.amenities.map((a) => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })),
        })),
        makesOffer: f.rooms.filter((h) => h.price != null).map((h) => ({
          '@type': 'Offer', name: h.name, url, priceCurrency: 'ARS', availability: 'https://schema.org/InStock',
          priceSpecification: { '@type': 'UnitPriceSpecification', price: h.price, priceCurrency: 'ARS', unitText: h.modo === 'persona' ? 'noche por persona' : 'noche', valueAddedTaxIncluded: f.iva_modo === 'incluido' },
        })),
        isPartOf: { '@id': `${SITIO}/#sitio` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: MARCA, item: SITIO },
          { '@type': 'ListItem', position: 2, name: f.province ?? 'Alojamientos', item: `${SITIO}/alojamientos` },
          ...(f.city ? [{ '@type': 'ListItem', position: 3, name: f.city, item: `${SITIO}/alojamientos?ciudad=${encodeURIComponent(f.city)}` }] : []),
          { '@type': 'ListItem', position: f.city ? 4 : 3, name: f.name, item: url },
        ],
      },
    ],
  }

  const reservaDirecta = f.reserva_online && f.rooms.length > 0
  const contacto = (
              <div className="tarjeta" style={{ display: 'grid', gap: 12 }}>
                <h2 className="subtitulo" style={{ fontSize: reservaDirecta ? 20 : undefined }}>{reservaDirecta ? t({ es: '¿Tenés dudas antes de reservar?', en: 'Questions before booking?', pt: 'Dúvidas antes de reservar?' }) : t({ es: 'Contactá directo', en: 'Contact the host directly', pt: 'Fale direto' })}</h2>
                {f.whatsapp ? (
                  <a className="btn" style={{ background: '#25D366', color: '#0B3B1F' }} href={`/ir/${f.slug}/whatsapp?m=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer nofollow">{t({ es: 'Consultar por WhatsApp', en: 'Ask on WhatsApp', pt: 'Consultar pelo WhatsApp' })}</a>
                ) : <p className="aviso info">{f.informativo ? t({ es: 'Este es un perfil informativo: el alojamiento todavía no se sumó a RentalMundo.', en: 'This is an info profile: the property hasn’t joined RentalMundo yet.', pt: 'Este é um perfil informativo: a hospedagem ainda não entrou no RentalMundo.' }) : t({ es: 'Este alojamiento todavía no tiene contacto directo en RentalMundo.', en: 'This place doesn’t offer direct contact on RentalMundo yet.', pt: 'Esta hospedagem ainda não tem contato direto no RentalMundo.' })}</p>}
                {f.phone && <p style={{ margin: 0 }}>{t({ es: 'Teléfono:', en: 'Phone:', pt: 'Telefone:' })} <a href={`tel:${f.phone.replace(/[^0-9+]/g, '')}`}>{f.phone}</a></p>}
                {f.email && <p style={{ margin: 0 }}>Email: <a href={`mailto:${f.email}`}>{f.email}</a></p>}
                {f.website && <p style={{ margin: 0 }}><a href={`/ir/${f.slug}/web`} target="_blank" rel="noopener noreferrer nofollow">{t({ es: 'Sitio web del alojamiento', en: 'Property website', pt: 'Site da hospedagem' })}</a></p>}
                <p className="chica" style={{ margin: 0 }}>{t({ es: 'RentalMundo no cobra comisión: lo que pagás va completo al alojamiento.', en: 'RentalMundo charges no commission: everything you pay goes to your host.', pt: 'O RentalMundo não cobra comissão: tudo o que você paga vai para a hospedagem.' })}</p>
              </div>
  )

  return (
    <>
      <Encabezado />
      <main id="contenido" tabIndex={-1} className="banda" style={{ paddingTop: 24 }}>
        {!f.informativo && <JsonLd datos={jsonLd} />}
        <article className="ancho" style={{ display: 'grid', gap: 28 }}>
          <nav className="chica" aria-label="Ruta"><Link href="/alojamientos">{t({ es: 'Alojamientos', en: 'Places to stay', pt: 'Hospedagens' })}</Link>{f.province && <> · {f.province}</>}{f.city && <> · {f.city}</>}</nav>
          <header className={f.photos.length ? undefined : 'dos'}>
            <div>
              <p className="chica" style={{ margin: 0 }}>{tipoEn(l, f.type_name)}</p>
              <h1 className="titulo">{f.name}</h1>
              <p style={{ margin: '.5em 0 0' }}>{[f.address, lugar].filter(Boolean).join(' · ')}</p>
              {f.opiniones > 0 && f.puntaje != null && <p style={{ margin: '.5em 0 0' }}><span className="estrellas" aria-hidden="true">{estrellas(f.puntaje)}</span> <strong>{Number(f.puntaje).toLocaleString('es-AR')}</strong> / 5 · <a href="#opiniones">{f.opiniones} {f.opiniones === 1 ? t({ es: 'opinión', en: 'review', pt: 'avaliação' }) : t({ es: 'opiniones', en: 'reviews', pt: 'avaliações' })}</a></p>}
              {f.reserva_online && f.rooms.length > 0 && <p style={{ margin: '12px 0 0' }}><a className="btn" href="#reservar">{t({ es: 'Reservar', en: 'Book now', pt: 'Reservar' })}</a></p>}
              {!f.informativo && (
                <form action={alternarFavorito} style={{ marginTop: 12 }}>
                  <input type="hidden" name="slug" value={f.slug} />
                  <button type="submit" className={`btn chico ${fav ? 'oscuro' : 'linea'}`} aria-pressed={!!fav}>
                    <span aria-hidden="true">{fav ? '♥' : '♡'}</span> {fav ? t({ es: 'Guardado en favoritos', en: 'Saved to favorites', pt: 'Salvo nos favoritos' }) : t({ es: 'Guardar en favoritos', en: 'Save to favorites', pt: 'Salvar nos favoritos' })}
                  </button>
                </form>
              )}
              {f.informativo && <p className="sello" style={{ marginTop: 12 }}>{t({ es: 'Perfil informativo · Administrado por RentalMundo', en: 'Info profile · Managed by RentalMundo', pt: 'Perfil informativo · Administrado pelo RentalMundo' })}</p>}
            </div>
            {f.photos.length === 0 && (f.cover_url
              ? <img src={f.cover_url} alt={`${t({ es: 'Foto de', en: 'Photo of', pt: 'Foto de' })} ${f.name}`} style={{ width: '100%', borderRadius: 'var(--radio)', aspectRatio: '16/10', objectFit: 'cover' }} />
              : <Paisaje semilla={f.slug} className="foto" />)}
          </header>

          {f.photos.length > 0 && (
            <Galeria fotos={f.photos.map((p, i) => ({ src: urlFoto(p), alt: `${t({ es: 'Foto', en: 'Photo', pt: 'Foto' })} ${i + 1} · ${f.name}` }))}
              textos={{ ver: t({ es: 'Ver fotos', en: 'See photos', pt: 'Ver fotos' }), cerrar: t({ es: 'Cerrar', en: 'Close', pt: 'Fechar' }), anterior: t({ es: 'Foto anterior', en: 'Previous photo', pt: 'Foto anterior' }), siguiente: t({ es: 'Foto siguiente', en: 'Next photo', pt: 'Próxima foto' }), de: t({ es: 'de', en: 'of', pt: 'de' }) }} />
          )}

          {(videos ?? []).length > 0 && (
            <section aria-labelledby="t-videos" style={{ display: 'grid', gap: 12, marginBottom: 24 }}>
              <h2 id="t-videos" className="subtitulo">{t({ es: 'Videos', en: 'Videos', pt: 'Vídeos' })}</h2>
              <div className="reels">{(videos ?? []).map((v, i) => (
                <figure key={v.path}>
                  <video src={urlVideo(v.path)} controls playsInline preload="metadata" aria-label={v.caption ?? `${t({ es: 'Video', en: 'Video', pt: 'Vídeo' })} ${i + 1} · ${f.name}`} />
                  {v.caption && <figcaption>{v.caption}</figcaption>}
                </figure>
              ))}</div>
            </section>
          )}

          {f.informativo && (
            <section className="tarjeta" style={{ background: 'var(--gris)', display: 'grid', gap: 10 }} aria-labelledby="t-reclamo">
              <h2 id="t-reclamo" className="subtitulo" style={{ fontSize: 20 }}>¿Sos propietario o administrador de {f.name}?</h2>
              <p style={{ margin: 0 }}>Este perfil lo armó RentalMundo con datos públicos para que los viajeros lo encuentren. Reclamalo gratis y sumá tus fotos, habitaciones, precios y tu WhatsApp. Sin comisiones por reserva.</p>
              <div><Link className="btn ambar" href={`/reclamar/${f.slug}`}>Reclamar este alojamiento</Link></div>
              {f.source_url && <p className="chica" style={{ margin: 0 }}>Más información: <a href={f.source_url} target="_blank" rel="noopener noreferrer nofollow">sitio externo</a></p>}
            </section>
          )}

          <div className="dos">
            <section style={{ display: 'grid', gap: 20 }}>
              {f.description && <div><h2 className="subtitulo">{t({ es: 'Sobre el alojamiento', en: 'About this place', pt: 'Sobre a hospedagem' })}</h2><p style={{ whiteSpace: 'pre-line' }}>{f.description}</p></div>}
              {f.amenities.length > 0 && <div><h2 className="subtitulo">{t({ es: 'Servicios', en: 'Amenities', pt: 'Comodidades' })}</h2><ul className="sellos" style={{ listStyle: 'none', padding: 0 }}>{f.amenities.map((a) => <li key={a} className="sello dir">{servicioEn(l, a)}</li>)}</ul></div>}
              {(f.check_in_time || f.check_out_time) && <p><strong>{t({ es: 'Horarios:', en: 'Times:', pt: 'Horários:' })}</strong> {f.check_in_time && `${t({ es: 'entrada desde las', en: 'check-in from', pt: 'entrada a partir das' })} ${f.check_in_time.slice(0, 5)}`}{f.check_in_time && f.check_out_time && ' · '}{f.check_out_time && `${t({ es: 'salida hasta las', en: 'check-out until', pt: 'saída até as' })} ${f.check_out_time.slice(0, 5)}`}</p>}
              {(f.policies || f.cancelacion || cobro) && <div><h2 className="subtitulo">{t({ es: 'Políticas', en: 'Policies', pt: 'Políticas' })}</h2>
                {f.cancelacion && <p><strong>{t({ es: 'Cancelación', en: 'Cancellation', pt: 'Cancelamento' })} {t(CANCELACION[f.cancelacion].nombre).toLowerCase()}:</strong> {t(CANCELACION[f.cancelacion])}</p>}
                {textoCobro && <p><strong>{t({ es: 'Pago de la seña:', en: 'Deposit:', pt: 'Pagamento do sinal:' })}</strong> {textoCobro}</p>}
                {f.policies && <p style={{ whiteSpace: 'pre-line' }}>{f.policies}</p>}</div>}
              {!f.informativo && <p className="chica" style={{ margin: 0 }}><Link href={`/denunciar?a=${f.slug}`}>{t({ es: 'Denunciar este alojamiento', en: 'Report this property', pt: 'Denunciar esta hospedagem' })}</Link></p>}
              {f.rooms.length > 0 && (
                <div><h2 className="subtitulo">{t({ es: 'Habitaciones', en: 'Rooms', pt: 'Quartos' })}</h2>
                  <div className="tabla" style={{ marginTop: 12 }}><table>
                    <thead><tr><th>{t({ es: 'Habitación', en: 'Room', pt: 'Quarto' })}</th><th>{t({ es: 'Capacidad', en: 'Sleeps', pt: 'Capacidade' })}</th><th className="num">{t({ es: 'Precio', en: 'Price', pt: 'Preço' })}</th></tr></thead>
                    <tbody>{f.rooms.map((h) => (
                      <tr key={h.id}><td><strong>{h.name}</strong>
                        {[h.beds, h.size ? `${h.size} m²` : null, h.min_noches > 1 ? `${t({ es: 'mínimo', en: 'minimum', pt: 'mínimo' })} ${h.min_noches} ${t({ es: 'noches', en: 'nights', pt: 'noites' })}` : null].some(Boolean) && <><br /><span className="chica">{[h.beds, h.size ? `${h.size} m²` : null, h.min_noches > 1 ? `${t({ es: 'mínimo', en: 'minimum', pt: 'mínimo' })} ${h.min_noches} ${t({ es: 'noches', en: 'nights', pt: 'noites' })}` : null].filter(Boolean).join(' · ')}</span></>}
                        {h.amenities?.length > 0 && <><br /><span className="chica">{h.amenities.map((a) => servicioEn(l, a)).join(' · ')}</span></>}
                      </td><td>{h.capacity} {h.capacity === 1 ? t({ es: 'persona', en: 'guest', pt: 'pessoa' }) : t({ es: 'personas', en: 'guests', pt: 'pessoas' })}</td><td className="num">{textoPrecio(h, ars, l)}{h.price != null && <span className="chica">{usd(h.price)}</span>}</td></tr>
                    ))}</tbody>
                  </table></div>
                </div>
              )}
              <div id="opiniones">
                <h2 className="subtitulo">{t({ es: 'Opiniones de huéspedes', en: 'Guest reviews', pt: 'Avaliações de hóspedes' })}</h2>
                {f.reviews.length === 0 ? <p className="chica">{t({ es: 'Todavía no hay opiniones. Solo pueden opinar quienes se alojaron con una reserva por RentalMundo.', en: 'No reviews yet. Only guests who stayed with an RentalMundo booking can review.', pt: 'Ainda não há avaliações. Só avalia quem se hospedou com uma reserva pelo RentalMundo.' })}</p> : f.reviews.map((o, i) => (
                  <div key={i} className="opinion">
                    <p style={{ margin: 0 }}><span className="estrellas" aria-label={`${o.rating}/5`}>{estrellas(o.rating)}</span> <b>{o.author}</b> · <span className="chica">{fecha(o.date)}</span></p>
                    {o.comment && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{o.comment}</p>}
                    {o.response && <p className="respuesta"><b>{t({ es: 'Respuesta del alojamiento:', en: 'Host reply:', pt: 'Resposta da hospedagem:' })}</b> {o.response}</p>}
                  </div>
                ))}
              </div>
              {f.lat && f.lng && <p><a href={`https://www.google.com/maps/search/?api=1&query=${f.lat},${f.lng}`} target="_blank" rel="noopener noreferrer">{t({ es: 'Ver ubicación en el mapa', en: 'See location on the map', pt: 'Ver localização no mapa' })}</a></p>}
            </section>

            <aside style={{ display: 'grid', gap: 16, position: 'sticky', top: 90 }}>
              {/* Con reserva online: primero disponibilidad y reservar; el WhatsApp queda abajo para dudas */}
              {reservaDirecta ? <>
              {f.rooms.length > 0 && (
                <div className="tarjeta" style={{ display: 'grid', gap: 12 }}>
                  <h2 className="subtitulo" style={{ fontSize: 20 }}>{t({ es: 'Disponibilidad', en: 'Availability', pt: 'Disponibilidade' })}</h2>
                  <CalendarioLibre completos={(completos ?? []) as string[]} hoy={hoy} l={l} />
                  {f.cancelacion && <p className="chica" style={{ margin: 0 }}><strong>{t({ es: 'Cancelación', en: 'Cancellation', pt: 'Cancelamento' })}:</strong> {t(CANCELACION[f.cancelacion])}</p>}
                  {textoCobro && <p className="chica" style={{ margin: 0 }}>{textoCobro}</p>}
                </div>
              )}
              {f.reserva_online && f.rooms.length > 0 && (
                <div className="tarjeta" id="reservar">
                  <h2 className="subtitulo" style={{ marginBottom: 12 }}>{t({ es: 'Reservá directo', en: 'Book direct', pt: 'Reserve direto' })}</h2>
                  {f.descuento_socio > 0 && (auth.user
                    ? <p className="aviso ok" style={{ marginTop: 0 }}><b>{Number(f.descuento_socio)}% {t({ es: 'de descuento RentalMundo', en: 'RentalMundo discount', pt: 'de desconto RentalMundo' })}</b> {t({ es: 'por reservar con tu cuenta. Se aplica solo.', en: 'for booking with your account. Applied automatically.', pt: 'por reservar com sua conta. Aplicado automaticamente.' })}</p>
                    : <p className="aviso info" style={{ marginTop: 0 }}><b>{Number(f.descuento_socio)}% {t({ es: 'menos con tu cuenta RentalMundo.', en: 'off with an RentalMundo account.', pt: 'a menos com sua conta RentalMundo.' })}</b> <Link href={`/login?volver=${encodeURIComponent(`/alojamiento/${f.slug}#reservar`)}`}>{t({ es: 'Ingresá', en: 'Sign in', pt: 'Entre' })}</Link> {t({ es: 'o', en: 'or', pt: 'ou' })} <Link href={`/registro?volver=${encodeURIComponent(`/alojamiento/${f.slug}#reservar`)}`}>{t({ es: 'creá tu cuenta gratis', en: 'create a free account', pt: 'crie sua conta grátis' })}</Link> {t({ es: 'antes de enviar. También podés reservar sin cuenta.', en: 'before sending. You can also book without an account.', pt: 'antes de enviar. Também dá para reservar sem conta.' })}</p>)}
                  <p className="chica" style={{ marginTop: 0 }}>{[
                    f.iva_modo === 'mas_iva' ? t({ es: 'Los precios no incluyen IVA: se suma 21 %.', en: 'Prices exclude VAT: 21% is added.', pt: 'Os preços não incluem IVA: soma-se 21%.' })
                      : f.iva_modo === 'incluido' ? t({ es: 'Precios con IVA incluido.', en: 'Prices include VAT.', pt: 'Preços com IVA incluído.' }) : t({ es: 'Precios sin IVA (no corresponde).', en: 'No VAT applies.', pt: 'Sem IVA (não se aplica).' }),
                    Number(f.limpieza) > 0 ? `${t({ es: 'Limpieza por estadía:', en: 'Cleaning fee per stay:', pt: 'Taxa de limpeza por estadia:' })} ${ars(Number(f.limpieza))}${usd(Number(f.limpieza))}.` : null,
                    t({ es: 'No pagás nada ahora: el alojamiento confirma y te avisamos por email.', en: 'You pay nothing now: the host confirms and we email you.', pt: 'Você não paga nada agora: a hospedagem confirma e avisamos por e-mail.' }),
                  ].filter(Boolean).join(' ')}</p>
                  {f.iva_extranjeros && l !== 'es' && <p className="aviso ok" style={{ marginTop: 0 }}>{t({ es: '', en: 'Foreign tourists: this property deducts the 21% VAT on lodging when you pay with a foreign card or account (show your passport).', pt: 'Turistas estrangeiros: esta hospedagem desconta os 21% de IVA da hospedagem se você pagar com cartão ou conta do exterior (apresente o passaporte).' })}</p>}
                  <Formulario accion={solicitarReserva} boton={t({ es: 'Reservar', en: 'Book now', pt: 'Reservar' })}>
                    <input type="hidden" name="slug" value={f.slug} />
                    <label>{t({ es: 'Habitación', en: 'Room', pt: 'Quarto' })}<select name="habitacion" required defaultValue="">
                      <option value="" disabled>{t({ es: 'Elegí una', en: 'Choose one', pt: 'Escolha um' })}</option>
                      {f.rooms.map((h) => <option key={h.id} value={h.id}>{h.name} · {t({ es: 'hasta', en: 'up to', pt: 'até' })} {h.capacity}{h.price != null ? ` · ${textoPrecio(h, ars, l)}` : ''}</option>)}
                    </select></label>
                    {f.planes.length > 0 && (
                      <label>{t({ es: 'Tarifa', en: 'Rate', pt: 'Tarifa' })}<select name="plan" defaultValue="">
                        <option value="">{t({ es: 'Estándar · según las políticas del alojamiento', en: 'Standard · per the property’s policies', pt: 'Padrão · conforme as políticas da hospedagem' })}</option>
                        {f.planes.map((p) => <option key={p.id} value={p.id}>{textoPlan(p, l)}</option>)}
                      </select><span className="ayuda">{t({ es: 'Algunas tarifas valen solo para ciertas habitaciones o piden más noches: si no corresponde, te avisamos al enviar.', en: 'Some rates apply only to certain rooms or need more nights: we’ll let you know when you send.', pt: 'Algumas tarifas valem só para certos quartos ou pedem mais noites: avisamos ao enviar.' })}</span></label>
                    )}
                    <div className="fila">
                      <label>{t({ es: 'Entrada', en: 'Check-in', pt: 'Entrada' })}<input type="date" name="entrada" required min={hoy} defaultValue={entrada} /></label>
                      <label>{t({ es: 'Salida', en: 'Check-out', pt: 'Saída' })}<input type="date" name="salida" required min={sumarDias(hoy, 1)} defaultValue={salida} /></label>
                    </div>
                    <div className="fila">
                      <label>{t({ es: 'Adultos', en: 'Adults', pt: 'Adultos' })}<input type="number" name="adultos" required min={1} max={30} defaultValue={huespedes} /></label>
                      <label>{f.ninos_gratis_hasta ? `${t({ es: 'Niños menores de', en: 'Children under', pt: 'Crianças menores de' })} ${f.ninos_gratis_hasta} (${t({ es: 'no pagan', en: 'free', pt: 'não pagam' })})` : t({ es: 'Niños', en: 'Children', pt: 'Crianças' })}<input type="number" name="ninos" min={0} max={30} defaultValue={0} /></label>
                    </div>
                    <label>{t({ es: 'Nombre y apellido', en: 'Full name', pt: 'Nome e sobrenome' })}<input name="nombre" required minLength={2} maxLength={120} autoComplete="name" /></label>
                    {!auth.user && <label>Email<input name="email" type="email" required maxLength={160} autoComplete="email" /><span className="ayuda">{t({ es: 'Para mandarte el código y que sigas tu reserva.', en: 'To send you the code so you can track your booking.', pt: 'Para enviar o código e você acompanhar a reserva.' })}</span></label>}
                    <label>{t({ es: 'Teléfono o WhatsApp (con código de país)', en: 'Phone or WhatsApp (with country code)', pt: 'Telefone ou WhatsApp (com código do país)' })}<input name="telefono" type="tel" required={!auth.user} maxLength={25} autoComplete="tel" pattern="[0-9+ ()\-]{8,25}" placeholder={l === 'es' ? 'Ej.: 3757 123456' : '+55 45 99999 9999'} /></label>
                    <label>{t({ es: 'Comentarios para el alojamiento', en: 'Notes for the host', pt: 'Comentários para a hospedagem' })}<textarea name="notas" maxLength={1000} /></label>
                    <Cotizacion cotizar={cotizar} l={l} moneda={moneda} />
                    <label className="check"><input type="checkbox" name="acepto" value="si" required /> {t({ es: 'Acepto las políticas del alojamiento. La reserva queda firme cuando el alojamiento la confirma.', en: 'I accept the property’s policies. The booking is final once the host confirms it.', pt: 'Aceito as políticas da hospedagem. A reserva fica firme quando a hospedagem confirma.' })}</label>
                  </Formulario>
                  {f.promos.length > 0 && <ul className="chica" style={{ margin: '12px 0 0', paddingLeft: 18 }}>{f.promos.map((p) => <li key={p.name}><b>{p.name}:</b> {textoPromo(p, l)}</li>)}</ul>}
                  {!auth.user && <p className="chica" style={{ margin: '12px 0 0' }}>{t({ es: 'Con tu cuenta RentalMundo seguís todas tus reservas en un lugar, dejás opiniones y accedés a descuentos exclusivos.', en: 'With an RentalMundo account you track all your bookings in one place, leave reviews and get exclusive discounts.', pt: 'Com sua conta RentalMundo você acompanha todas as reservas, deixa avaliações e tem descontos exclusivos.' })} <Link href="/registro">{t({ es: 'Crear cuenta', en: 'Create account', pt: 'Criar conta' })}</Link></p>}
                </div>
              )}
              {contacto}
              </> : <>
              {contacto}
              {f.rooms.length > 0 && (
                <div className="tarjeta" style={{ display: 'grid', gap: 12 }}>
                  <h2 className="subtitulo" style={{ fontSize: 20 }}>{t({ es: 'Disponibilidad', en: 'Availability', pt: 'Disponibilidade' })}</h2>
                  <CalendarioLibre completos={(completos ?? []) as string[]} hoy={hoy} l={l} />
                  {f.cancelacion && <p className="chica" style={{ margin: 0 }}><strong>{t({ es: 'Cancelación', en: 'Cancellation', pt: 'Cancelamento' })}:</strong> {t(CANCELACION[f.cancelacion])}</p>}
                  {textoCobro && <p className="chica" style={{ margin: 0 }}>{textoCobro}</p>}
                </div>
              )}
              </>}
            </aside>
          </div>
        </article>
      </main>
      <Pie />
    </>
  )
}
