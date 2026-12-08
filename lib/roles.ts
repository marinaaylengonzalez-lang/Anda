// Roles del equipo de un alojamiento y qué pantallas abre cada uno.
// El equipo (más de una persona) está desde el plan Gestioná. La base de datos vuelve a controlar todo:
// administrador todo; recepción solo reservas y huéspedes; limpieza solo su lista.
export type Rol = 'owner' | 'admin' | 'recepcion' | 'limpieza'

export const ROLES: Record<Rol, { nombre: string; detalle: string }> = {
  owner: { nombre: 'Administrador', detalle: 'Todo: reservas, ficha, precios, fotos, resultados, plan, cobros online y equipo. Es quien creó el alojamiento y no se puede quitar.' },
  admin: { nombre: 'Administrador', detalle: 'Todo: reservas, ficha, precios, fotos, resultados, plan, cobros online y equipo.' },
  recepcion: { nombre: 'Recepción', detalle: 'Solo reservas: su pantalla de recepción con llegadas y salidas, reservas, calendario y huéspedes. No ve ingresos ni cambia precios.' },
  limpieza: { nombre: 'Limpieza', detalle: 'Solo la lista de limpieza del día, sin datos de los huéspedes.' },
}

/** Qué puede hacer cada rol, para la tabla de la pantalla Equipo (administrador agrupa dueño y encargado). */
export const PERMISOS: { tarea: string; roles: Rol[] }[] = [
  { tarea: 'Plan, cobros online y equipo', roles: ['admin'] },
  { tarea: 'Ficha, unidades, precios, fotos y canales', roles: ['admin'] },
  { tarea: 'Ingresos, estadísticas y planillas', roles: ['admin'] },
  { tarea: 'Reservas, calendario y huéspedes', roles: ['admin', 'recepcion'] },
  { tarea: 'Marcar llegadas y salidas', roles: ['admin', 'recepcion'] },
  { tarea: 'Lista de limpieza', roles: ['admin', 'recepcion', 'limpieza'] },
]

const dentro = (ruta: string, base: string) => ruta === base || ruta.startsWith(base + '/')
const RECEPCION = ['/business/recepcion', '/business/reservas', '/business/calendario', '/business/huespedes', '/business/limpieza']

export function permitido(rol: Rol | null, ruta: string) {
  if (rol === 'owner' || rol === 'admin') return ruta !== '/business/recepcion'
  if (rol === 'recepcion') return RECEPCION.some((b) => dentro(ruta, b))
  if (rol === 'limpieza') return dentro(ruta, '/business/limpieza')
  return false
}

/** Pantalla de inicio de cada rol. */
export const inicioDe = (rol: Rol | null) =>
  rol === 'limpieza' ? '/business/limpieza' : rol === 'recepcion' ? '/business/recepcion' : '/business'

/** Quién ve plata: estadísticas, cobrado del mes y planillas. */
export const esAdministrador = (rol: Rol | null) => rol === 'owner' || rol === 'admin'
export const veIngresos = esAdministrador
