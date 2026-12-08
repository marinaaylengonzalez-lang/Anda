import { contextoNegocio } from '@/lib/negocio'
import { ESTADOS } from '@/lib/formato'
import { veIngresos } from '@/lib/roles'

// Planilla para el contador o para Excel: separador ";" y BOM para que Excel en castellano lea bien los acentos.
// Las celdas que empiezan con = + - @ se anteponen con ' para que la planilla no las ejecute como fórmula.
const celda = (v: unknown) => {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const csv = (cabecera: string[], filas: unknown[][]) => '﻿' + [cabecera, ...filas].map((f) => f.map(celda).join(';')).join('\r\n')

type Res = { code: string; status: string; check_in: string; check_out: string; adults: number; children: number; total_ars: number | null
  cleaning_ars: number | null; vat_ars: number | null; source: string; created_at: string; guests: { full_name: string; phone: string | null; email: string | null } | null; rooms: { name: string; type_name: string } | null }

export async function GET(_: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params
  const { sb, est, tiene, rol } = await contextoNegocio()
  if (!est) return new Response('Sin alojamiento', { status: 404 })
  if (!veIngresos(rol)) return new Response('Sin permiso', { status: 403 })
  let contenido: string
  if (tipo === 'reservas' && tiene('reservas')) {
    const { data } = await sb.from('reservations')
      .select('code, status, check_in, check_out, adults, children, total_ars, cleaning_ars, vat_ars, source, created_at, guests(full_name, phone, email), rooms(name, type_name)')
      .eq('establishment_id', est.id).order('check_in', { ascending: false }).limit(5000)
    contenido = csv(['Código', 'Estado', 'Entrada', 'Salida', 'Noches', 'Tipo', 'Unidad', 'Huésped', 'Teléfono', 'Email', 'Adultos', 'Niños', 'Total ARS', 'Limpieza ARS', 'IVA ARS', 'Origen', 'Creada'],
      ((data ?? []) as unknown as Res[]).map((r) => [r.code, ESTADOS[r.status] ?? r.status, r.check_in, r.check_out,
        Math.round((Date.parse(r.check_out) - Date.parse(r.check_in)) / 864e5), r.rooms?.type_name, r.rooms?.name, r.guests?.full_name, r.guests?.phone, r.guests?.email,
        r.adults, r.children, r.total_ars, r.cleaning_ars, r.vat_ars, r.source === 'anda' ? 'RentalMundo' : r.source, r.created_at.slice(0, 10)]))
  } else if (tipo === 'huespedes' && tiene('crm')) {
    const { data } = await sb.rpc('mis_huespedes', { p_est: est.id })
    contenido = csv(['Huésped', 'Email', 'Teléfono', 'Estadías', 'Noches', 'Gastó ARS', 'Última estadía', 'Próxima reserva', 'Volvió'],
      ((data ?? []) as { nombre: string; email: string | null; telefono: string | null; estadias: number; noches: number; total: number; ultima: string | null; proxima: string | null; vuelve: boolean }[])
        .map((h) => [h.nombre, h.email, h.telefono, h.estadias, h.noches, h.total, h.ultima, h.proxima, h.vuelve ? 'Sí' : 'No']))
  } else {
    return new Response('Esta descarga no está incluida en tu plan.', { status: 403 })
  }
  const nombre = `${est.slug}-${tipo}-${new Date().toISOString().slice(0, 10)}.csv`
  return new Response(contenido, { headers: {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${nombre}"`,
    'Cache-Control': 'private, no-store',
  } })
}
