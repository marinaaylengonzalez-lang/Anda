import Link from 'next/link'
import Image from 'next/image'
import { dinero } from '@/lib/formato'
import { urlFoto } from '@/lib/fotos'
import { refUsd, traductor, tipoEn, type Idioma } from '@/lib/idioma-textos'
import { Paisaje } from './Dibujos'

export type Resultado = {
  slug: string; name: string; type_name: string | null; province: string | null; city: string | null
  resumen: string | null; cover_url: string | null; foto: string | null; desde_ars: number | null
  whatsapp: boolean; reserva_online: boolean; destacado: boolean; informativo: boolean; puntaje: number | null; opiniones: number; descuento_socio?: number | null; verificado?: boolean; lat?: number | null; lng?: number | null; disponible?: boolean | null; moneda?: string
}

export default function TarjetaAlojamiento({ a, consulta = '', l = 'es', cambio, noches }: { a: Resultado; consulta?: string; l?: Idioma; cambio?: number | null; noches?: number }) {
  const t = traductor(l)
  return (
    <Link className="ficha" href={`/alojamiento/${a.slug}${consulta}`}>
      {/* Fotos propias: optimizadas por Next (tamaño justo y WebP). Portadas externas: tal cual. */}
      {a.foto ? <Image className="foto" src={urlFoto(a.foto)} alt={`${t({ es: 'Foto de', en: 'Photo of', pt: 'Foto de' })} ${a.name}`} width={640} height={400} sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 380px" />
        : a.cover_url ? <img className="foto" src={a.cover_url} alt={`${t({ es: 'Foto de', en: 'Photo of', pt: 'Foto de' })} ${a.name}`} loading="lazy" /> : <Paisaje className="foto" semilla={a.slug} />}
      <div className="cuerpo">
        <div className="sellos">
          {a.disponible && <span className="sello libre">{t({ es: 'Libre en tus fechas', en: 'Available on your dates', pt: 'Livre nas suas datas' })}</span>}
          {a.verificado && <span className="sello ok"><span aria-hidden="true">✓ </span>{t({ es: 'Verificado', en: 'Verified', pt: 'Verificado' })}</span>}
          {a.destacado && <span className="sello">{t({ es: 'Destacado', en: 'Featured', pt: 'Destaque' })}</span>}
          {Number(a.descuento_socio) > 0 && <span className="sello socio">{Number(a.descuento_socio)}% {t({ es: 'menos con cuenta RentalMundo', en: 'off with a RentalMundo account', pt: 'a menos com conta RentalMundo' })}</span>}
          {a.reserva_online && <span className="sello dir">{t({ es: 'Reserva directa', en: 'Book direct', pt: 'Reserva direta' })}</span>}
          {a.informativo ? <span className="sello bas">{t({ es: 'Perfil informativo', en: 'Info profile', pt: 'Perfil informativo' })}</span> : !a.whatsapp && !a.reserva_online && <span className="sello bas">{t({ es: 'Perfil básico', en: 'Basic profile', pt: 'Perfil básico' })}</span>}
        </div>
        <h3>{a.name}</h3>
        <p className="donde">{[tipoEn(l, a.type_name), [a.city, a.province].filter(Boolean).join(', ')].filter(Boolean).join(t({ es: ' en ', en: ' in ', pt: ' em ' }))}</p>
        {a.opiniones > 0 && a.puntaje != null && <p className="precio"><span className="estrellas" aria-hidden="true">★</span> <strong>{Number(a.puntaje).toLocaleString('es-AR')}</strong> · {a.opiniones} {a.opiniones === 1 ? t({ es: 'opinión', en: 'review', pt: 'avaliação' }) : t({ es: 'opiniones', en: 'reviews', pt: 'avaliações' })} {t({ es: 'de huéspedes RentalMundo', en: 'from RentalMundo guests', pt: 'de hóspedes RentalMundo' })}</p>}
        {a.desde_ars != null && <p className="precio">{t({ es: 'Desde', en: 'From', pt: 'A partir de' })} <strong>{dinero(a.desde_ars, a.moneda)}</strong>{refUsd(l, a.desde_ars, cambio, a.moneda)} {t({ es: 'por noche', en: 'per night', pt: 'por noite' })}</p>}
        {a.desde_ars != null && noches && noches > 1 && <p className="precio" style={{ color: 'var(--suave)' }}>{t({ es: `${noches} noches desde`, en: `${noches} nights from`, pt: `${noches} noites a partir de` })} <strong>{dinero(a.desde_ars * noches, a.moneda)}</strong> {t({ es: 'aprox., sin cargos extra', en: 'approx., before extra fees', pt: 'aprox., sem taxas extras' })}</p>}
        {a.whatsapp && <p className="precio" style={{ color: '#0F5F33', fontWeight: 600 }}>{t({ es: 'WhatsApp directo', en: 'Direct WhatsApp', pt: 'WhatsApp direto' })}</p>}
      </div>
    </Link>
  )
}
