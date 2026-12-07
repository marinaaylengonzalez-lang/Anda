'use server'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase'
import { claveServidor, crearPreferencia, mpListo, tokenVigente, type CuentaCifrada } from '@/lib/mercadopago'
import { campo } from '@/lib/formato'
import { textos } from '@/lib/idioma'

export type Reserva = { code: string; status: string; check_in: string; check_out: string; adults: number; children: number; total: number | null
  room: string; alojamiento: string; slug: string; whatsapp: string | null
  limpieza: number | null; iva: number | null; iva_modo: string | null
  titular: string | null; sena: number | null }
export type Resultado = { reserva?: Reserva; email?: string; error?: string } | null

export async function consultarReserva(_: Resultado, fd: FormData): Promise<Resultado> {
  const { t } = await textos()
  const codigo = campo(fd, 'codigo', 8).toUpperCase(), email = campo(fd, 'email', 160)
  if (!/^[A-F0-9]{8}$/.test(codigo)) return { error: t({ es: 'El código tiene 8 letras y números, como 7EDE8E78.', en: 'The code has 8 letters and numbers, like 7EDE8E78.', pt: 'O código tem 8 letras e números, como 7EDE8E78.' }) }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: t({ es: 'Escribí el email que usaste al reservar.', en: 'Enter the email you used to book.', pt: 'Escreva o e-mail que usou ao reservar.' }) }
  const sb = await supabaseServidor()
  const { data } = await sb.rpc('consultar_reserva', { p_code: codigo, p_email: email })
  return data ? { reserva: data as Reserva, email } : { error: t({ es: 'No encontramos una reserva con ese código y ese email. Revisá los dos datos.', en: 'We couldn’t find a booking with that code and email. Please check both.', pt: 'Não encontramos reserva com esse código e e-mail. Confira os dois dados.' }) }
}

/** Seña con Mercado Pago: el cobro se crea con la cuenta del alojamiento, así el dinero le llega directo a él. */
export async function pagarSena(_: Resultado, fd: FormData): Promise<Resultado> {
  const { t } = await textos()
  const codigo = campo(fd, 'codigo', 8).toUpperCase(), email = campo(fd, 'email', 160)
  const fallo = { error: t({ es: 'No pudimos abrir Mercado Pago. Probá de nuevo en unos minutos o escribile al alojamiento.', en: 'We couldn’t open Mercado Pago. Try again in a few minutes or message the host.', pt: 'Não conseguimos abrir o Mercado Pago. Tente de novo em alguns minutos ou fale com a hospedagem.' }) }
  if (!/^[A-F0-9]{8}$/.test(codigo) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !mpListo()) return fallo
  const sb = await supabaseServidor()
  const { data } = await sb.rpc('mp_pago_reserva', { p_clave: claveServidor(), p_code: codigo, p_email: email })
  const d = data as (CuentaCifrada & { id: string; code: string; alojamiento: string; monto: number; email: string | null }) | null
  if (!d || !(Number(d.monto) > 0)) return { error: t({ es: 'Esta reserva no tiene una seña para pagar online.', en: 'This booking has no deposit to pay online.', pt: 'Esta reserva não tem sinal para pagar online.' }) }
  let enlace: string
  try {
    enlace = await crearPreferencia(await tokenVigente(sb, d), { id: d.id, code: d.code, titulo: `Seña reserva ${d.code} · ${d.alojamiento}`, monto: Number(d.monto), email: d.email })
  } catch (e) {
    console.error('Seña con Mercado Pago', e)
    return fallo
  }
  redirect(enlace)
}
