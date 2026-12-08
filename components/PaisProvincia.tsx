'use client'
import { useState } from 'react'

export type Provincia = { id: number; name: string; pais: string }
const PAISES = [{ code: 'AR', name: 'Argentina', zona: 'Provincia' }, { code: 'BR', name: 'Brasil', zona: 'Estado' }]

/** País + provincia (Argentina) o estado (Brasil). La moneda del alojamiento sale del país: pesos o reales. */
export default function PaisProvincia({ provincias, name = 'provincia', defaultValue, required, aviso }: {
  provincias: Provincia[]; name?: string; defaultValue?: number | null; required?: boolean; aviso?: boolean
}) {
  const inicial = provincias.find((p) => p.id === defaultValue)?.pais ?? 'AR'
  const [pais, setPais] = useState(inicial)
  const zona = PAISES.find((p) => p.code === pais)!.zona
  return (
    <div className="fila">
      <label>País<select name="pais" value={pais} onChange={(e) => setPais(e.target.value)}>
        {PAISES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
      </select>{aviso && pais !== inicial && <span className="ayuda">Al cambiar de país cambia la moneda de tus precios ({pais === 'BR' ? 'reales' : 'pesos'}): revisalos después de guardar.</span>}</label>
      <label>{zona}<select key={pais} name={name} required={required} defaultValue={provincias.find((p) => p.id === defaultValue && p.pais === pais)?.id ?? ''}>
        <option value="" disabled={required}>Elegí</option>
        {provincias.filter((p) => p.pais === pais).map((p) => <option key={p.id} value={p.id} data-pais={p.pais}>{p.name}</option>)}
      </select></label>
    </div>
  )
}
