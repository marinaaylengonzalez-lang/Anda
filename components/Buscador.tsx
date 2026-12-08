import { hoyAR, sumarDias } from '@/lib/formato'
import { textos, tipoEn } from '@/lib/idioma'

type Props = {
  provincias: { id: number; name: string; pais?: string }[]
  tipos: { code: string; name: string }[]
  valores?: Record<string, string | undefined>
}

/** Buscador nativo (GET a /alojamientos): funciona aunque no cargue JavaScript. */
export default async function Buscador({ provincias, tipos, valores = {} }: Props) {
  const hoy = hoyAR()
  const { l, t } = await textos()
  return (
    <form className="buscador" action="/alojamientos" method="get" role="search" aria-label={t({ es: 'Buscar alojamientos', en: 'Search places to stay', pt: 'Buscar hospedagens' })}>
      <div className="campo ancho2">
        <label htmlFor="b-prov">{t({ es: 'Provincia o estado', en: 'Province or state', pt: 'Província ou estado' })}</label>
        <select id="b-prov" name="provincia" defaultValue={valores.provincia ?? ''}>
          <option value="">{t({ es: 'Todos los destinos', en: 'All destinations', pt: 'Todos os destinos' })}</option>
          {[['AR', 'Argentina'], ['BR', t({ es: 'Brasil', en: 'Brazil', pt: 'Brasil' })]].map(([c, n]) => (
            <optgroup key={c} label={n}>{provincias.filter((p) => (p.pais ?? 'AR') === c).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
          ))}
        </select>
      </div>
      <div className="campo ancho2">
        <label htmlFor="b-ciudad">{t({ es: 'Ciudad o destino', en: 'City or destination', pt: 'Cidade ou destino' })}</label>
        <input id="b-ciudad" name="ciudad" type="search" maxLength={60} placeholder={t({ es: 'Ej.: Bariloche', en: 'e.g. Iguazú', pt: 'Ex.: Iguazú' })} defaultValue={valores.ciudad ?? ''} autoComplete="off" />
      </div>
      <div className="campo">
        <label htmlFor="b-entrada">{t({ es: 'Entrada', en: 'Check-in', pt: 'Entrada' })}</label>
        <input id="b-entrada" name="entrada" type="date" min={hoy} defaultValue={valores.entrada ?? ''} />
      </div>
      <div className="campo">
        <label htmlFor="b-salida">{t({ es: 'Salida', en: 'Check-out', pt: 'Saída' })}</label>
        <input id="b-salida" name="salida" type="date" min={sumarDias(hoy, 1)} defaultValue={valores.salida ?? ''} />
      </div>
      <div className="campo">
        <label htmlFor="b-tipo">{t({ es: 'Tipo', en: 'Type', pt: 'Tipo' })}</label>
        <select id="b-tipo" name="tipo" defaultValue={valores.tipo ?? ''}>
          <option value="">{t({ es: 'Todos', en: 'All', pt: 'Todos' })}</option>
          {tipos.map((x) => <option key={x.code} value={x.code}>{l === 'es' ? x.name : tipoEn(l, x.code)}</option>)}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="b-hues">{t({ es: 'Huéspedes', en: 'Guests', pt: 'Hóspedes' })}</label>
        <input id="b-hues" name="huespedes" type="number" inputMode="numeric" min={1} max={30} defaultValue={valores.huespedes ?? '2'} />
      </div>
      <button className="btn" type="submit">{t({ es: 'Buscar', en: 'Search', pt: 'Buscar' })}</button>
    </form>
  )
}
