'use server'
import { supabaseServidor } from '@/lib/supabase'
import { campo } from '@/lib/formato'
import { textos } from '@/lib/idioma'

export type Reserva = { code: string; status: string; check_in: string; check_out: string; adults: number; children: number; total: number | null
  room: string; alojamiento: string; slug: string; whatsapp: string | null
  limpieza: number | null; iva: number | null; iva_modo: string | null }
export type Resultado = { reserva?: Reserva; error?: string } | null

export async function consultarReserva(_: Resultado, fd: FormData): Promise<Resultado> {
  const { t } = await textos()
  const codigo = campo(fd, 'codigo', 8).toUpperCase(), email = campo(fd, 'email', 160)
  if (!/^[A-F0-9]{8}$/.test(codigo)) return { error: t({ es: 'El código tiene 8 letras y números, como 7EDE8E78.', en: 'The code has 8 letters and numbers, like 7EDE8E78.', pt: 'O código tem 8 letras e números, como 7EDE8E78.' }) }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: t({ es: 'Escribí el email que usaste al reservar.', en: 'Enter the email you used to book.', pt: 'Escreva o e-mail que usou ao reservar.' }) }
  const sb = await supabaseServidor()
  const { data } = await sb.rpc('consultar_reserva', { p_code: codigo, p_email: email })
  return data ? { reserva: data as Reserva } : { error: t({ es: 'No encontramos una reserva con ese código y ese email. Revisá los dos datos.', en: 'We couldn’t find a booking with that code and email. Please check both.', pt: 'Não encontramos reserva com esse código e e-mail. Confira os dois dados.' }) }
}
