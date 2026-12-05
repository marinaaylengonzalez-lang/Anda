type ErrorDB = { code?: string; message?: string } | null | undefined

/** Traduce errores de la base a mensajes claros. Los avisos propios (P0001) ya vienen redactados. */
export function mensajeError(e: ErrorDB, porDefecto = 'No pudimos guardar los cambios. Probá de nuevo.') {
  if (!e) return porDefecto
  if (e.code === 'P0001' && e.message) return e.message
  if (e.code === '23P01') return 'Esa habitación ya está tomada en esas fechas.'
  if (e.code === '42501') return 'Tu plan no incluye esta función o no tenés permiso para hacerlo.'
  if (e.code === '23514') return 'Revisá los datos: hay un campo con un formato que no es válido.'
  if (e.code === '23505') return 'Ese dato ya existe.'
  return porDefecto
}

export type Estado = { ok?: string; error?: string } | null
