import { hoyAR, sumarDias } from '@/lib/formato'

type Props = {
  provincias: { id: number; name: string }[]
  tipos: { code: string; name: string }[]
  valores?: Record<string, string | undefined>
}

/** Buscador nativo (GET a /alojamientos): funciona aunque no cargue JavaScript. */
export default function Buscador({ provincias, tipos, valores = {} }: Props) {
  const hoy = hoyAR()
  return (
    <form className="buscador" action="/alojamientos" method="get" role="search" aria-label="Buscar alojamientos">
      <div className="campo ancho2">
        <label htmlFor="b-prov">Provincia</label>
        <select id="b-prov" name="provincia" defaultValue={valores.provincia ?? ''}>
          <option value="">Todo el país</option>
          {provincias.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div className="campo ancho2">
        <label htmlFor="b-ciudad">Ciudad o destino</label>
        <input id="b-ciudad" name="ciudad" type="search" maxLength={60} placeholder="Ej.: Bariloche" defaultValue={valores.ciudad ?? ''} autoComplete="off" />
      </div>
      <div className="campo">
        <label htmlFor="b-entrada">Entrada</label>
        <input id="b-entrada" name="entrada" type="date" min={hoy} defaultValue={valores.entrada ?? ''} />
      </div>
      <div className="campo">
        <label htmlFor="b-salida">Salida</label>
        <input id="b-salida" name="salida" type="date" min={sumarDias(hoy, 1)} defaultValue={valores.salida ?? ''} />
      </div>
      <div className="campo">
        <label htmlFor="b-tipo">Tipo</label>
        <select id="b-tipo" name="tipo" defaultValue={valores.tipo ?? ''}>
          <option value="">Todos</option>
          {tipos.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="b-hues">Huéspedes</label>
        <input id="b-hues" name="huespedes" type="number" inputMode="numeric" min={1} max={30} defaultValue={valores.huespedes ?? '2'} />
      </div>
      <button className="btn" type="submit">Buscar</button>
    </form>
  )
}
