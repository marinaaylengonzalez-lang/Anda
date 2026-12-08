import Formulario from '@/components/Formulario'
import { cambiarEstadoReserva } from '@/app/business/acciones'

/** Botón de un toque para cambiar el estado de una reserva (confirmar, llegó, se fue…). */
export default function Rapido({ id, estado, texto, clase = 'linea', confirmar }: { id: string; estado: string; texto: string; clase?: string; confirmar?: string }) {
  return (
    <Formulario accion={cambiarEstadoReserva} boton={texto} claseBoton={`chico ${clase}`} className="rapido" confirmar={confirmar}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={estado} />
    </Formulario>
  )
}
