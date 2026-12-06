import Link from 'next/link'
import { ars } from '@/lib/formato'
import { urlFoto } from '@/lib/fotos'
import { Paisaje } from './Dibujos'

export type Resultado = {
  slug: string; name: string; type_name: string | null; province: string | null; city: string | null
  resumen: string | null; cover_url: string | null; foto: string | null; desde_ars: number | null
  whatsapp: boolean; reserva_online: boolean; destacado: boolean; informativo: boolean; puntaje: number | null; opiniones: number; descuento_socio?: number | null
}

export default function TarjetaAlojamiento({ a, consulta = '' }: { a: Resultado; consulta?: string }) {
  return (
    <Link className="ficha" href={`/alojamiento/${a.slug}${consulta}`}>
      {a.foto || a.cover_url ? <img className="foto" src={a.foto ? urlFoto(a.foto) : a.cover_url!} alt={`Foto de ${a.name}`} loading="lazy" /> : <Paisaje className="foto" semilla={a.slug} />}
      <div className="cuerpo">
        <div className="sellos">
          {a.destacado && <span className="sello">Destacado</span>}
          {Number(a.descuento_socio) > 0 && <span className="sello socio">{Number(a.descuento_socio)}% menos con cuenta ANDÁ</span>}
          {a.reserva_online && <span className="sello dir">Reserva directa</span>}
          {a.informativo ? <span className="sello bas">Perfil informativo</span> : !a.whatsapp && !a.reserva_online && <span className="sello bas">Perfil básico</span>}
        </div>
        <h3>{a.name}</h3>
        <p className="donde">{[a.type_name, [a.city, a.province].filter(Boolean).join(', ')].filter(Boolean).join(' en ')}</p>
        {a.opiniones > 0 && a.puntaje != null && <p className="precio"><span className="estrellas" aria-hidden="true">★</span> <strong>{Number(a.puntaje).toLocaleString('es-AR')}</strong> · {a.opiniones} {a.opiniones === 1 ? 'opinión' : 'opiniones'} de huéspedes ANDÁ</p>}
        {a.desde_ars != null && <p className="precio">Desde <strong>{ars(a.desde_ars)}</strong> por noche</p>}
        {a.whatsapp && <p className="precio" style={{ color: '#0F5F33', fontWeight: 600 }}>WhatsApp directo</p>}
      </div>
    </Link>
  )
}
