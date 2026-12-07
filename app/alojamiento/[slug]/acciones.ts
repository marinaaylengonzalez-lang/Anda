'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase'
import { campo, esFecha } from '@/lib/formato'
import { mensajeError, type Estado } from '@/lib/errores'
import { textos } from '@/lib/idioma'
import { avisarSolicitud } from '@/lib/email'

export async function solicitarReserva(_: Estado, fd: FormData): Promise<Estado> {
  const { l, t } = await textos()
  const slug = campo(fd, 'slug', 90)
  const habitacion = campo(fd, 'habitacion', 40)
  const entrada = campo(fd, 'entrada', 10)
  const salida = campo(fd, 'salida', 10)
  const adultos = Number(fd.get('adultos'))
  const ninos = Number(fd.get('ninos') || 0)
  const nombre = campo(fd, 'nombre', 120)
  if (!/^[0-9a-f-]{36}$/.test(habitacion)) return { error: t({ es: 'Elegí una habitación.', en: 'Choose a room.', pt: 'Escolha um quarto.' }) }
  if (!esFecha(entrada) || !esFecha(salida) || salida <= entrada) return { error: t({ es: 'Revisá las fechas: la salida tiene que ser después de la entrada.', en: 'Check the dates: check-out must be after check-in.', pt: 'Confira as datas: a saída deve ser depois da entrada.' }) }
  if (!Number.isInteger(adultos) || adultos < 1 || !Number.isInteger(ninos) || ninos < 0) return { error: t({ es: 'Indicá cuántas personas viajan.', en: 'Tell us how many people are traveling.', pt: 'Informe quantas pessoas viajam.' }) }
  const plan = campo(fd, 'plan', 40)
  const email = campo(fd, 'email', 160).toLowerCase()
  const telefono = campo(fd, 'telefono', 25)
  if (nombre.length < 2) return { error: t({ es: 'Escribí tu nombre y apellido.', en: 'Enter your full name.', pt: 'Escreva seu nome e sobrenome.' }) }
  if (plan && !/^[0-9a-f-]{36}$/.test(plan)) return { error: t({ es: 'Elegí una tarifa.', en: 'Choose a rate.', pt: 'Escolha uma tarifa.' }) }
  if (fd.get('acepto') !== 'si') return { error: t({ es: 'Tenés que aceptar las condiciones del alojamiento para enviar la solicitud.', en: 'Please accept the property’s policies to send the request.', pt: 'Aceite as políticas da hospedagem para enviar o pedido.' }) }

  const sb = await supabaseServidor()
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: t({ es: 'Escribí tu email para recibir la confirmación.', en: 'Enter your email to get the confirmation.', pt: 'Escreva seu e-mail para receber a confirmação.' }) }
    if (!/^[0-9+ ()-]{8,25}$/.test(telefono)) return { error: t({ es: 'Escribí tu teléfono con código de área.', en: 'Enter your phone number with country and area code.', pt: 'Escreva seu telefone com código do país e de área.' }) }
  }
  const { data, error } = await sb.rpc('solicitar_reserva', {
    p_slug: slug, p_room: habitacion, p_check_in: entrada, p_check_out: salida, p_adultos: adultos, p_ninos: ninos,
    p_nombre: nombre, p_telefono: telefono, p_notas: campo(fd, 'notas', 1000), p_plan: plan || null, p_email: auth.user ? null : email,
  })
  if (error) return { error: mensajeError(error, t({ es: 'No pudimos enviar la solicitud. Probá de nuevo.', en: 'We couldn’t send the request. Please try again.', pt: 'Não conseguimos enviar o pedido. Tente de novo.' })) }
  // Emails de aviso (viajero y alojamiento). Si fallan, la reserva igual queda hecha.
  const { data: aviso } = await sb.rpc('aviso_nueva_reserva', { p_code: data, p_email: auth.user?.email ?? email, p_lang: l })
  if (aviso) await avisarSolicitud(aviso, l)
  return auth.user
    ? { ok: l === 'en' ? `Done! Your request ${data} was sent. The host has to confirm it: track it in “My bookings”.` : l === 'pt' ? `Pronto! Seu pedido ${data} foi enviado. A hospedagem precisa confirmar: acompanhe em “Minhas reservas”.` : `Listo. Tu solicitud ${data} quedó enviada. El alojamiento la tiene que confirmar: la seguís en “Mi cuenta”.` }
    : { ok: l === 'en' ? `Done! Your request ${data} was sent. Save this code: with it and your email you can track it on RentalMundo (Track your booking). The host will confirm.` : l === 'pt' ? `Pronto! Seu pedido ${data} foi enviado. Guarde este código: com ele e seu e-mail você acompanha no RentalMundo (Acompanhe sua reserva). A hospedagem vai confirmar.` : `Listo. Tu solicitud ${data} quedó enviada. Guardá ese código: con él y tu email la seguís en RentalMundo (Mi reserva). El alojamiento te va a confirmar.` }
}

/** Guarda o quita un alojamiento de los favoritos del viajero. Sin sesión, lo manda a ingresar y vuelve a la ficha. */
export async function alternarFavorito(fd: FormData) {
  const slug = campo(fd, 'slug', 90)
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) return
  const sb = await supabaseServidor()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) redirect(`/login?volver=${encodeURIComponent(`/alojamiento/${slug}`)}`)
  const { data: est } = await sb.from('establishments').select('id').eq('slug', slug).eq('status', 'publicado').maybeSingle()
  if (!est) return
  const { data: ya } = await sb.from('favorites').select('establishment_id').eq('user_id', user.id).eq('establishment_id', est.id).maybeSingle()
  if (ya) await sb.from('favorites').delete().eq('user_id', user.id).eq('establishment_id', est.id)
  else await sb.from('favorites').insert({ user_id: user.id, establishment_id: est.id })
  revalidatePath(`/alojamiento/${slug}`)
  revalidatePath('/mi-cuenta')
}

export type Cotizacion = { noches: number; total: number; limpieza: number; iva: number; iva_modo: string | null; promo: string | null; descuento: number | null; socio: number | null; plan: string | null } | null

/** Total en vivo mientras el viajero elige habitación y fechas (mismo cálculo que la reserva: temporadas, tarifa, promos y descuento). */
export async function cotizar(fd: FormData): Promise<Cotizacion> {
  const habitacion = campo(fd, 'habitacion', 40), entrada = campo(fd, 'entrada', 10), salida = campo(fd, 'salida', 10), plan = campo(fd, 'plan', 40)
  const adultos = Number(fd.get('adultos') || 1), ninos = Number(fd.get('ninos') || 0)
  if (!/^[0-9a-f-]{36}$/.test(habitacion) || !esFecha(entrada) || !esFecha(salida) || salida <= entrada) return null
  if (!Number.isInteger(adultos) || adultos < 1 || adultos > 30 || !Number.isInteger(ninos) || ninos < 0 || ninos > 30) return null
  if (plan && !/^[0-9a-f-]{36}$/.test(plan)) return null
  const sb = await supabaseServidor()
  const { data: auth } = await sb.auth.getUser()
  const { data } = await sb.rpc('cotizar_estadia', { p_room: habitacion, p_in: entrada, p_out: salida, p_adultos: adultos, p_ninos: ninos, p_plan: plan || null, p_socio: !!auth.user })
  return (data as Cotizacion) ?? null
}
