'use server'
import { supabaseServidor } from '@/lib/supabase'
import { campo } from '@/lib/formato'

export type Reserva = { code: string; status: string; check_in: string; check_out: string; adults: number; children: number; total: number | null
  room: string; alojamiento: string; slug: string; whatsapp: string | null }
export type Resultado = { reserva?: Reserva; error?: string } | null

export async function consultarReserva(_: Resultado, fd: FormData): Promise<Resultado> {
  const codigo = campo(fd, 'codigo', 8).toUpperCase(), email = campo(fd, 'email', 160)
  if (!/^[A-F0-9]{8}$/.test(codigo)) return { error: 'El código tiene 8 letras y números, como 7EDE8E78.' }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Escribí el email que usaste al reservar.' }
  const sb = await supabaseServidor()
  const { data } = await sb.rpc('consultar_reserva', { p_code: codigo, p_email: email })
  return data ? { reserva: data as Reserva } : { error: 'No encontramos una reserva con ese código y ese email. Revisá los dos datos.' }
}
