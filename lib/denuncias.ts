// Motivos de denuncia (la base marca como graves: cobro sin servicio, alojamiento falso y trato)
export const MOTIVOS_DENUNCIA: Record<string, string> = {
  cobro_sin_servicio: 'Cobró una seña o pago y no prestó el servicio',
  alojamiento_falso: 'El alojamiento no existe o los datos son falsos',
  no_respeta_reserva: 'No respetó una reserva confirmada',
  no_devuelve_sena: 'No devolvió una seña según su política de cancelación',
  no_coincide: 'El lugar no coincide con lo publicado',
  trato: 'Trato agresivo o discriminación',
  otro: 'Otro problema',
}
