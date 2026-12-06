'use server'
import { supabaseServidor } from '@/lib/supabase'
import { campo, esFecha } from '@/lib/formato'
import { mensajeError, type Estado } from '@/lib/errores'

export async function solicitarReserva(_: Estado, fd: FormData): Promise<Estado> {
  const slug = campo(fd, 'slug', 90)
  const habitacion = campo(fd, 'habitacion', 40)
  const entrada = campo(fd, 'entrada', 10)
  const salida = campo(fd, 'salida', 10)
  const adultos = Number(fd.get('adultos'))
  const ninos = Number(fd.get('ninos') || 0)
  const nombre = campo(fd, 'nombre', 120)
  if (!/^[0-9a-f-]{36}$/.test(habitacion)) return { error: 'Elegí una habitación.' }
  if (!esFecha(entrada) || !esFecha(salida) || salida <= entrada) return { error: 'Revisá las fechas: la salida tiene que ser después de la entrada.' }
  if (!Number.isInteger(adultos) || adultos < 1 || !Number.isInteger(ninos) || ninos < 0) return { error: 'Indicá cuántas personas viajan.' }
  const plan = campo(fd, 'plan', 40)
  const email = campo(fd, 'email', 160).toLowerCase()
  const telefono = campo(fd, 'telefono', 25)
  if (nombre.length < 2) return { error: 'Escribí tu nombre y apellido.' }
  if (plan && !/^[0-9a-f-]{36}$/.test(plan)) return { error: 'Elegí una tarifa.' }
  if (fd.get('acepto') !== 'si') return { error: 'Tenés que aceptar las condiciones del alojamiento para enviar la solicitud.' }

  const sb = await supabaseServidor()
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Escribí tu email para recibir la confirmación.' }
    if (!/^[0-9+ ()-]{8,25}$/.test(telefono)) return { error: 'Escribí tu teléfono con código de área.' }
  }
  const { data, error } = await sb.rpc('solicitar_reserva', {
    p_slug: slug, p_room: habitacion, p_check_in: entrada, p_check_out: salida, p_adultos: adultos, p_ninos: ninos,
    p_nombre: nombre, p_telefono: telefono, p_notas: campo(fd, 'notas', 1000), p_plan: plan || null, p_email: auth.user ? null : email,
  })
  if (error) return { error: mensajeError(error, 'No pudimos enviar la solicitud. Probá de nuevo.') }
  return auth.user
    ? { ok: `Listo. Tu solicitud ${data} quedó enviada. El alojamiento la tiene que confirmar: la seguís en “Mi cuenta”.` }
    : { ok: `Listo. Tu solicitud ${data} quedó enviada. Guardá ese código: con él y tu email la seguís en ANDÁ (Mi reserva). El alojamiento te va a confirmar.` }
}
