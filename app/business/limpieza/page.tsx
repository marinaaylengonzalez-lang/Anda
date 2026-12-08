import Link from 'next/link'
import Formulario from '@/components/Formulario'
import { contextoNegocio } from '@/lib/negocio'
import { marcarLimpieza } from '../acciones'

type Unidad = { id: string; name: string; type_name: string | null; limpieza: 'lista' | 'sucia' | 'limpiando'; entran: number | null; sale: boolean; ocupada: boolean }
const ESTADO = { sucia: 'Para limpiar', limpiando: 'Limpiando', lista: 'Lista' }

const Boton = ({ unidad, estado, texto, clase }: { unidad: string; estado: string; texto: string; clase: string }) => (
  <Formulario accion={marcarLimpieza} boton={texto} claseBoton={`chico ${clase}`} className="rapido">
    <input type="hidden" name="unidad" value={unidad} /><input type="hidden" name="estado" value={estado} />
  </Formulario>
)

export default async function Limpieza() {
  const { sb, est, tiene } = await contextoNegocio()
  if (!est) return null
  if (!tiene('reservas')) return (<><header><h1>Limpieza del día</h1></header><p className="aviso info">Disponible desde el plan con reservas. <Link href="/business/plan">Ver planes</Link></p></>)
  // La base devuelve solo lo que limpieza necesita: unidades, estado y quién entra o sale (sin datos del huésped)
  const { data } = await sb.rpc('limpieza_del_dia', { p_est: est.id })
  const filas = ((data ?? []) as Unidad[]).map((x) => {
    // Prioridad: lo que hay que dejar listo para alguien que entra hoy
    const urgencia = x.limpieza !== 'lista' && x.entran ? 0 : x.limpieza !== 'lista' ? 1 : 2
    return { ...x, urgencia }
  }).sort((a, b) => a.urgencia - b.urgencia || a.name.localeCompare(b.name))
  const pendientes = filas.filter((f) => f.limpieza !== 'lista').length

  return (
    <>
      <header><div><h1>Limpieza del día</h1><p style={{ margin: '.4em 0 0' }}>{pendientes ? `${pendientes} ${pendientes === 1 ? 'unidad para limpiar' : 'unidades para limpiar'}.` : 'Todo listo. ¡Buen trabajo!'} Primero, las que tienen huésped entrando hoy.</p></div></header>
      <ul className="limpieza">{filas.map((f) => (
        <li key={f.id} className={f.limpieza}>
          <div>
            <strong>{f.name}</strong>{f.type_name && f.type_name !== f.name ? <span className="chica"> · {f.type_name}</span> : null}
            <p className="chica" style={{ margin: '2px 0 0' }}>
              {[f.sale && 'Salió o sale hoy', f.entran && `Entra hoy (${f.entran} pers.)`, f.ocupada && 'Ocupada: no molestar'].filter(Boolean).join(' · ') || 'Sin movimiento hoy'}
            </p>
          </div>
          <span className={`estado-limpieza ${f.limpieza}`}>{ESTADO[f.limpieza]}</span>
          <div className="acciones">
            {f.limpieza === 'sucia' && <Boton unidad={f.id} estado="limpiando" texto="Empezar" clase="linea" />}
            {f.limpieza !== 'lista' && <Boton unidad={f.id} estado="lista" texto="Lista" clase="oscuro" />}
            {f.limpieza === 'lista' && <Boton unidad={f.id} estado="sucia" texto="Marcar para limpiar" clase="linea" />}
          </div>
        </li>
      ))}</ul>
    </>
  )
}
